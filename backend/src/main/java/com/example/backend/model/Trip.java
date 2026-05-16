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
@Document(collection = "trips")
public class Trip {
    @Id
    private String id;

    @Field("customerId")
    private String customerId;

    @Field("driverId")
    private String driverId;

    @Field("status")
    private String status; // SEARCHING, MATCHED, IN_PROGRESS, COMPLETED, CANCELLED

    @Field("pickup")
    private LocationInfo pickup;

    @Field("destination")
    private LocationInfo destination;

    @Field("distanceKm")
    private double distanceKm;

    @Field("durationMinutes")
    private int durationMinutes;

    @Field("price")
    private int price;

    @Field("currency")
    private String currency;

    @Field("paymentMethod")
    private String paymentMethod;

    @Field("vehicleType")
    private String vehicleType;

    @Field("createdAt")
    private LocalDateTime createdAt;
}
