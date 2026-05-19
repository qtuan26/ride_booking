package com.example.backend.controller;

import com.example.backend.dto.request.ApiResource;
import com.example.backend.dto.request.ChatMessageRequest;
import com.example.backend.dto.response.ChatMessageResponse;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final JwtUtils jwtUtils;

    /**
     * POST /api/chat/send
     * Gửi tin nhắn
     */
    @PostMapping("/send")
    public ApiResource<ChatMessageResponse> send(
            @RequestHeader("Authorization") String bearer,
            @RequestBody ChatMessageRequest request) {

        String senderId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        ChatMessageResponse response = chatService.sendMessage(senderId, request);
        return ApiResource.ok(response, "SUCCESS");
    }

    /**
     * GET /api/chat/{tripId}/history
     * Lấy lịch sử chat
     */
    @GetMapping("/{tripId}/history")
    public ApiResource<List<ChatMessageResponse>> getHistory(
            @RequestHeader("Authorization") String bearer,
            @PathVariable String tripId) {

        String requesterId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        List<ChatMessageResponse> history = chatService.getHistory(tripId, requesterId);
        return ApiResource.ok(history, "SUCCESS");
    }
}
