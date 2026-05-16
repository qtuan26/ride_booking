package com.example.backend.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Document(collection = "ride_requests")
public class RideRequest {
    @Id
    private String id;

    @Field("tripId")
    private String tripId;

    @Field("driverId")
    private String driverId;

    @Field("status")
    private String status; // PENDING, ACCEPTED, REJECTED, EXPIRED

    @Field("sentAt")
    private LocalDateTime sentAt;

    @Field("expiredAt")
    private LocalDateTime expiredAt;
}
