package com.arianaislam.phishshield.behaviour;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Starts the whole application and checks the API through HTTP-style requests. */
@SpringBootTest
class BehaviourEventApiTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc api;

    @BeforeEach
    void setUp() {
        api = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void storesEventsAndReturnsTheAnalysis() throws Exception {
        send("{\"sessionId\":\"abc-123\",\"event\":{\"type\":\"phishing_link_click\"}}", 202);

        api.perform(get("/api/behavior-events/sessions/abc-123/analysis"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.riskScore").value(35))
                .andExpect(jsonPath("$.classification").value("Moderate risk"));
    }

    @Test
    void rejectsScriptInjectionInTheEventType() throws Exception {
        send("{\"sessionId\":\"abc\",\"event\":{\"type\":\"<img src=x onerror=alert(1)>\"}}", 400);
    }

    @Test
    void rejectsScriptInjectionInTheSessionId() throws Exception {
        send("{\"sessionId\":\"<script>\",\"event\":{\"type\":\"click\"}}", 400);
    }

    @Test
    void rejectsEventsWithMissingFields() throws Exception {
        send("{}", 400);
        send("{\"sessionId\":\"abc\"}", 400);
    }

    private void send(String json, int expectedStatus) throws Exception {
        api.perform(post("/api/behavior-events").contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().is(expectedStatus));
    }
}
