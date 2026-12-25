package com.arianaislam.phishshield.behaviour;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** REST API that stores behaviour events and returns the risk analysis for a session. */
@RestController
@RequestMapping("/api/behavior-events")
public class BehaviourEventController {

    private static final Pattern SESSION_ID = Pattern.compile("[A-Za-z0-9-]{1,64}");
    private static final Pattern EVENT_TYPE = Pattern.compile("[a-z_]{1,40}");
    private static final int MAX_PAYLOAD_LENGTH = 4_000;

    private final BehaviourEventRepository repository;
    private final BehaviourAnalysisService analysisService;
    private final ObjectMapper objectMapper;

    public BehaviourEventController(BehaviourEventRepository repository,
                                   BehaviourAnalysisService analysisService,
                                   ObjectMapper objectMapper) {
        this.repository = repository;
        this.analysisService = analysisService;
        this.objectMapper = objectMapper;
    }

    /** Stores one event. Anyone can call this, so malformed input is rejected with 400. */
    @PostMapping
    public ResponseEntity<Void> createEvent(@RequestBody Map<String, Object> payload)
            throws JsonProcessingException {

        if (!(payload.get("sessionId") instanceof String sessionId) || !SESSION_ID.matcher(sessionId).matches()) {
            return ResponseEntity.badRequest().build();
        }
        if (!(payload.get("event") instanceof Map<?, ?> eventData)
                || !(eventData.get("type") instanceof String eventType)
                || !EVENT_TYPE.matcher(eventType).matches()) {
            return ResponseEntity.badRequest().build();
        }
        String payloadJson = objectMapper.writeValueAsString(payload);
        if (payloadJson.length() > MAX_PAYLOAD_LENGTH) {
            return ResponseEntity.badRequest().build();
        }

        BehaviourEvent event = new BehaviourEvent();
        event.setSessionId(sessionId);
        event.setReceivedAt(Instant.now());
        event.setEventType(eventType);
        event.setPayloadJson(payloadJson);
        repository.save(event);

        return ResponseEntity.accepted().build();
    }

    @GetMapping
    public List<BehaviourEvent> listEvents() {
        return repository.findAll();
    }

    @GetMapping("/sessions/{sessionId}/analysis")
    public BehaviourAnalysisService.SessionAnalysis getSessionAnalysis(@PathVariable("sessionId") String sessionId) {
        return analysisService.analyze(repository.findBySessionIdOrderByReceivedAtAsc(sessionId));
    }
}
