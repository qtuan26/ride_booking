package com.example.backend.model;


import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Document(collection = "messages")
public class Message {

    @Id
    private String id;

    @Indexed
    @Field("tripId")
    private String tripId;

    @Field("senderId")
    private String senderId;

    @Field("senderRole")
    private String senderRole; // CUSTOMER | DRIVER

    @Field("senderName")
    private String senderName;

    @Field("content")
    private String content;

    @Field("sentAt")
    private LocalDateTime sentAt;

    @Field("read")
    private boolean read;
}
