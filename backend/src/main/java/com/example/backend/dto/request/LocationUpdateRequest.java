package com.example.backend.dto.request;


import lombok.Data;

@Data
public class LocationUpdateRequest {
    private double lat;
    private double lng;
}
