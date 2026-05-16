package com.example.backend.model;

import lombok.*;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class LocationInfo {
    private String address;
    private GeoJsonPoint location;  // GeoJSON { type: "Point", coordinates: [lng, lat] }
}