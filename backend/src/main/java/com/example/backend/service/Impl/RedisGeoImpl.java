package com.example.backend.service.Impl;

import com.example.backend.service.RedisGeoService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.geo.*;
import org.springframework.data.redis.connection.RedisGeoCommands;
import org.springframework.data.redis.core.GeoOperations;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class RedisGeoImpl implements RedisGeoService {

    private final RedisTemplate<String, Object> redisTemplate;

    private static final long DRIVER_ONLINE_TTL_SECONDS = 300;

    private String geoKey(String vehicleType)  { return "drivers:geo:" + vehicleType.toUpperCase(); }
    private String locKey(String driverId)     { return "driver:loc:"  + driverId; }
    private String onlineKey(String driverId)  { return "driver:online:" + driverId; }

    @Override
    public void updateDriverLocation(String driverId, String vehicleType, double lat, double lng) {
        redisTemplate.opsForGeo().add(geoKey(vehicleType), new Point(lng, lat), driverId);

        redisTemplate.opsForHash().put(locKey(driverId), "lat", String.valueOf(lat));
        redisTemplate.opsForHash().put(locKey(driverId), "lng", String.valueOf(lng));
        redisTemplate.expire(locKey(driverId), DRIVER_ONLINE_TTL_SECONDS, TimeUnit.SECONDS);

        redisTemplate.opsForValue().set(onlineKey(driverId), "1",
                DRIVER_ONLINE_TTL_SECONDS, TimeUnit.SECONDS);

        log.debug("Redis GEO updated — driver={} type={} lat={} lng={}", driverId, vehicleType, lat, lng);
    }

    @Override
    public void removeDriverLocation(String driverId, String vehicleType) {
        redisTemplate.opsForGeo().remove(geoKey(vehicleType), driverId);
        redisTemplate.delete(locKey(driverId));
        redisTemplate.delete(onlineKey(driverId));
        log.debug("Redis GEO fully removed — driver={}", driverId);
    }

    @Override
    public void removeFromMatchingPool(String driverId, String vehicleType) {
        // Chỉ xóa khỏi sorted-set GEO — driver:loc và driver:online vẫn sống
        // để updateDriverLocation() và getDriverLocation() tiếp tục hoạt động trong chuyến
        redisTemplate.opsForGeo().remove(geoKey(vehicleType), driverId);
        log.debug("Redis GEO pool removed (loc kept) — driver={}", driverId);
    }

    @Override
    public List<String> findNearbyDriverIds(String vehicleType, double pickupLat, double pickupLng,
                                            double maxKm, Set<String> excludedIds, int limit) {
        GeoOperations<String, Object> geo = redisTemplate.opsForGeo();

        Circle circle = new Circle(
                new Point(pickupLng, pickupLat),
                new Distance(maxKm, Metrics.KILOMETERS)
        );

        RedisGeoCommands.GeoRadiusCommandArgs args = RedisGeoCommands.GeoRadiusCommandArgs
                .newGeoRadiusArgs()
                .sortAscending()
                .limit(limit + excludedIds.size());

        GeoResults<RedisGeoCommands.GeoLocation<Object>> results =
                geo.radius(geoKey(vehicleType), circle, args);

        if (results == null) return Collections.emptyList();

        return results.getContent().stream()
                .map(r -> r.getContent().getName().toString())
                .filter(id -> !excludedIds.contains(id))
                .limit(limit)
                .collect(Collectors.toList());
    }

    @Override
    public double[] getDriverLocation(String driverId) {
        Object lat = redisTemplate.opsForHash().get(locKey(driverId), "lat");
        Object lng = redisTemplate.opsForHash().get(locKey(driverId), "lng");
        if (lat == null || lng == null) return null;
        return new double[]{ Double.parseDouble(lat.toString()),
                Double.parseDouble(lng.toString()) };
    }

    @Override
    public boolean isDriverOnline(String driverId) {
        return Boolean.TRUE.equals(redisTemplate.hasKey(onlineKey(driverId)));
    }
}