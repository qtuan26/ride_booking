package com.example.backend.dto.response;

import lombok.*;
import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ChatMessageResponse {
    private String id;
    private String tripId;
    private String senderId;
    private String senderRole;
    private String senderName;
    private String content;
    private LocalDateTime sentAt;
    private boolean read;
}