package com.example.backend.dto.request;


import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class DriverStatusRequest {

    @JsonProperty("isOnline")
    private boolean isOnline;
    private double lat;
    private double lng;
}
