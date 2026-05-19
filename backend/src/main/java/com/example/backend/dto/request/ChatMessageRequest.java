package com.example.backend.dto.request;

import lombok.Data;

@Data
public class ChatMessageRequest {
    private String tripId;
    private String content;
}