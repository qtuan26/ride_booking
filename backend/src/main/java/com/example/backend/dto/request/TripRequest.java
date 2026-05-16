package com.example.backend.dto.request;

import lombok.Data;

@Data
public class TripRequest {
    private double pickupLng;
    private double pickupLat;
    private String pickupAddress;

    private double destinationLng;
    private double destinationLat;
    private String destinationAddress;


    private String vehicleType;   // BIKE, CAR, ...
    private String paymentMethod; // CASH, CARD
    private double distanceKm;
    private int durationMinutes;
    private int price;

}
