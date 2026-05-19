package com.example.backend.controller;

import com.example.backend.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.Map;

@Controller
@Slf4j
@RequiredArgsConstructor
public class WebRTCSignalController {

    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Client gửi: { type, tripId, targetUserId, callType, sdp?, candidate? }
     * Server forward đến /topic/webrtc/{targetUserId}
     *
     * type có thể là:
     *   CALL_OFFER     — gửi offer SDP
     *   CALL_ANSWER    — gửi answer SDP
     *   ICE_CANDIDATE  — gửi ICE candidate
     *   CALL_REJECT    — từ chối cuộc gọi
     *   CALL_HANGUP    — kết thúc cuộc gọi
     *   CALL_BUSY      — máy bận
     */
    @MessageMapping("/webrtc.signal")
    public void signal(@Payload Map<String, Object> payload) {
        String targetUserId = (String) payload.get("targetUserId");
        String type         = (String) payload.get("type");

        if (targetUserId == null || type == null) {
            log.warn("WebRTC signal thiếu targetUserId hoặc type");
            return;
        }

        log.info("WebRTC signal [{}] → user {}", type, targetUserId);
        messagingTemplate.convertAndSend("/topic/webrtc/" + targetUserId, payload);
    }
}