package com.example.backend.dto.response;

import lombok.*;
import java.time.LocalDateTime;

@Data
@Builder
public class TripHistoryResponse {
    private String        tripId;
    private String        pickup;
    private String        destination;
    private double        distanceKm;
    private int           durationMinutes;
    private int           price;
    private String        paymentMethod;
    private String        vehicleType;
    private LocalDateTime createdAt;
}