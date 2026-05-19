package com.example.backend.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.index.GeoSpatialIndexType;
import org.springframework.data.mongodb.core.index.GeoSpatialIndexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Document(collection = "drivers")
public class Driver {
    @Id
    private String id;

//    @Field("userId")
//    private String userId;

    @Field("vehicle")
    private Vehicle vehicle;

    @Field("isOnline")
    private boolean isOnline;

    @Field("isBusy")
    private boolean isBusy;

    @Field("currentLocation")
    @GeoSpatialIndexed(type = GeoSpatialIndexType.GEO_2DSPHERE)
    private GeoJsonPoint currentLocation;  // [longitude, latitude]

    @Field("rating")
    private double rating;

    @Field("totalTrips")
    private int totalTrips;

}
