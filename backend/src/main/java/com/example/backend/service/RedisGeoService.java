package com.example.backend.service;

import java.util.List;
import java.util.Set;

public interface RedisGeoService {

    void updateDriverLocation(String driverId, String vehicleType, double lat, double lng);

    /** Xóa hoàn toàn — dùng khi driver offline */
    void removeDriverLocation(String driverId, String vehicleType);

    /** Chỉ xóa khỏi GEO matching pool, giữ driver:loc để tracking tiếp — dùng khi driver nhận chuyến */
    void removeFromMatchingPool(String driverId, String vehicleType);

    List<String> findNearbyDriverIds(String vehicleType, double pickupLat, double pickupLng,
                                     double maxKm, Set<String> excludedIds, int limit);

    double[] getDriverLocation(String driverId);

    boolean isDriverOnline(String driverId);
}