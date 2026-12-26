package com.arianaislam.phishshield.behaviour;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Rule-based risk scoring for one session.
 *
 * Falling for the phish (clicking the link, submitting details) drives the score.
 * Rushed behaviour only adds context. Its total is capped below the "Moderate risk"
 * threshold, so someone who is just quick is never flagged for speed alone.
 */
@Service
public class BehaviourAnalysisService {

    static final int LINK_CLICK_POINTS = 35;
    static final int SUBMIT_DETAILS_POINTS = 45;
    static final int MAX_RUSHED_POINTS = 20;
    /** Small enough that someone who clicked the link is still at least "Moderate risk". */
    static final int REPORT_POINTS = 10;

    static final int MODERATE_THRESHOLD = 25;
    static final int HIGH_THRESHOLD = 50;

    private final ObjectMapper objectMapper;

    public BehaviourAnalysisService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public SessionAnalysis analyze(List<BehaviourEvent> events) {
        if (events == null || events.isEmpty()) {
            return new SessionAnalysis(0, "No events", List.of());
        }

        int clicks = 0;
        int keyPresses = 0;
        boolean clickedPhishingLink = false;
        boolean submittedDetails = false;
        boolean reportedPhish = false;
        boolean reportedRealEmail = false;
        Integer firstInteractionMs = null;
        Integer sessionMs = null;

        for (BehaviourEvent event : events) {
            if (event.getEventType() == null) continue;
            switch (event.getEventType()) {
                case "click" -> clicks++;
                case "keydown" -> keyPresses++;
                case "phishing_link_click" -> clickedPhishingLink = true;
                case "phishing_verify_submit" -> submittedDetails = true;
                case "phishing_reported" -> reportedPhish = true;
                case "false_report" -> reportedRealEmail = true;
                case "first_interaction" -> firstInteractionMs = readInt(event, "timeSincePageLoadMs");
                case "session_end" -> sessionMs = readInt(event, "timeOnPageMs");
                default -> { } // other events are shown on the timeline but not scored
            }
        }

        List<String> factors = new ArrayList<>();
        int score = 0;

        if (submittedDetails) {
            score += SUBMIT_DETAILS_POINTS;
            factors.add("Submitted details on the phishing page");
        }
        if (clickedPhishingLink) {
            score += LINK_CLICK_POINTS;
            factors.add("Clicked a phishing link in an email");
        }
        score += Math.min(MAX_RUSHED_POINTS, rushedPoints(clicks, keyPresses, firstInteractionMs, sessionMs, factors));

        if (reportedPhish) {
            score = Math.max(0, score - REPORT_POINTS);
            factors.add("Reported a phishing email, which lowers the risk");
        }
        if (reportedRealEmail) {
            factors.add("Reported a real email by mistake, which doesn't change the score");
        }

        return new SessionAnalysis(score, classify(score), factors);
    }

    private int rushedPoints(int clicks, int keyPresses, Integer firstInteractionMs, Integer sessionMs,
                             List<String> factors) {
        int points = 0;
        if (firstInteractionMs != null && firstInteractionMs < 2_000) {
            points += 10;
            factors.add("Very fast first interaction (" + firstInteractionMs + "ms)");
        }
        if (sessionMs != null && sessionMs > 0) {
            int actions = clicks + keyPresses;
            if (sessionMs < 8_000 && actions > 2) {
                points += 10;
                factors.add("Short session (" + sessionMs + "ms) with little time to read");
            }
            double actionsPerSecond = actions / (sessionMs / 1000.0);
            if (actionsPerSecond > 2.0) {
                points += 10;
                factors.add(String.format(Locale.ROOT, "High action rate (%.1f per second)", actionsPerSecond));
            }
        }
        return points;
    }

    private static String classify(int score) {
        if (score >= HIGH_THRESHOLD) return "High risk";
        if (score >= MODERATE_THRESHOLD) return "Moderate risk";
        return "Low risk";
    }

    /** Reads a number from the stored event, or null if it is missing or malformed. */
    private Integer readInt(BehaviourEvent event, String field) {
        try {
            JsonNode value = objectMapper.readTree(event.getPayloadJson()).path("event").path(field);
            return value.isNumber() ? value.asInt() : null;
        } catch (JsonProcessingException | IllegalArgumentException e) {
            return null;
        }
    }

    public record SessionAnalysis(int riskScore, String classification, List<String> factors) {
    }
}
