package com.arianaislam.phishshield.behaviour;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BehaviourEventRepository extends JpaRepository<BehaviourEvent, Long> {

    List<BehaviourEvent> findBySessionIdOrderByReceivedAtAsc(String sessionId);
}
