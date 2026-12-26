package com.arianaislam.phishshield.behaviour;

import com.arianaislam.phishshield.behaviour.BehaviourAnalysisService.SessionAnalysis;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BehaviourAnalysisServiceTest {

    private final BehaviourAnalysisService service = new BehaviourAnalysisService(new ObjectMapper());

    @Test
    void emptySessionScoresZero() {
        SessionAnalysis result = service.analyze(List.of());
        assertEquals(0, result.riskScore());
        assertEquals("No events", result.classification());
    }

    @Test
    void readingEmailsWithoutClickingTheLinkIsLowRisk() {
        SessionAnalysis result = service.analyze(List.of(
                event("first_interaction", "\"timeSincePageLoadMs\":5000"),
                event("mail_login", ""), event("mail_email_click", ""), event("mail_email_click", ""),
                event("session_end", "\"timeOnPageMs\":60000")));
        assertEquals(0, result.riskScore());
        assertEquals("Low risk", result.classification());
    }

    /** The original scoring marked this kind of session "Suspicious". */
    @Test
    void beingFastIsNeverEnoughToBeFlagged() {
        SessionAnalysis result = service.analyze(List.of(
                event("first_interaction", "\"timeSincePageLoadMs\":300"),
                event("click", ""), event("click", ""), event("mail_login", ""),
                event("keydown", ""), event("keydown", ""),
                event("session_end", "\"timeOnPageMs\":1500,\"maxScrollDepthPercent\":0")));
        assertEquals(3, result.factors().size());
        assertEquals(20, result.riskScore());
        assertEquals("Low risk", result.classification());
    }

    @Test
    void clickingThePhishingLinkIsModerateRisk() {
        SessionAnalysis result = service.analyze(List.of(event("phishing_link_click", "")));
        assertEquals(35, result.riskScore());
        assertEquals("Moderate risk", result.classification());
    }

    /** The original scoring ignored this event completely. */
    @Test
    void submittingDetailsIsHighRisk() {
        SessionAnalysis result = service.analyze(List.of(
                event("phishing_link_click", ""), event("phishing_verify_submit", "")));
        assertEquals(80, result.riskScore());
        assertEquals("High risk", result.classification());
        assertTrue(result.factors().contains("Submitted details on the phishing page"));
    }

    @Test
    void repeatingAnActionDoesNotScoreTwice() {
        SessionAnalysis result = service.analyze(List.of(
                event("phishing_link_click", ""), event("phishing_link_click", "")));
        assertEquals(35, result.riskScore());
    }

    @Test
    void reportingAPhishLowersTheScore() {
        SessionAnalysis result = service.analyze(List.of(
                event("phishing_link_click", ""), event("phishing_verify_submit", ""), event("phishing_reported", "")));
        assertEquals(70, result.riskScore());
    }

    @Test
    void reportingNeverHidesAClickedLink() {
        SessionAnalysis result = service.analyze(List.of(
                event("phishing_link_click", ""), event("phishing_reported", ""), event("phishing_reported", "")));
        assertEquals(25, result.riskScore());
        assertEquals("Moderate risk", result.classification());
    }

    @Test
    void theScoreNeverGoesBelowZero() {
        assertEquals(0, service.analyze(List.of(event("phishing_reported", ""))).riskScore());
    }

    @Test
    void reportingARealEmailDoesNotChangeTheScore() {
        SessionAnalysis result = service.analyze(List.of(event("phishing_link_click", ""), event("false_report", "")));
        assertEquals(35, result.riskScore());
        assertEquals(2, result.factors().size());
    }

    @Test
    void malformedDataIsIgnored() {
        BehaviourEvent broken = event("session_end", "");
        broken.setPayloadJson("not json");
        assertEquals(0, service.analyze(List.of(broken)).riskScore());
    }

    private static BehaviourEvent event(String type, String fields) {
        BehaviourEvent event = new BehaviourEvent();
        event.setSessionId("test");
        event.setEventType(type);
        event.setPayloadJson("{\"event\":{\"type\":\"" + type + "\"" + (fields.isEmpty() ? "" : "," + fields) + "}}");
        return event;
    }
}
