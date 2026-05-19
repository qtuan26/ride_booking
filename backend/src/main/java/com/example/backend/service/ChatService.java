package com.example.backend.service;

import com.example.backend.dto.request.ChatMessageRequest;
import com.example.backend.dto.response.ChatMessageResponse;
import java.util.List;

public interface ChatService {
    ChatMessageResponse sendMessage(String senderId, ChatMessageRequest request);
    List<ChatMessageResponse> getHistory(String tripId, String requesterId);
}