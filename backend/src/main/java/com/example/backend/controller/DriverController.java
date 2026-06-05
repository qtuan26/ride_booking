package com.example.backend.controller;


import com.example.backend.dto.request.ApiResource;
import com.example.backend.dto.request.DriverStatusRequest;
import com.example.backend.dto.request.LocationUpdateRequest;
import com.example.backend.dto.response.DriverPublicResponse;
import com.example.backend.dto.response.DriverStatusResponse;
import com.example.backend.model.Driver;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.DriverService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("api/drivers")
@RequiredArgsConstructor
public class DriverController {

    private final DriverService driverService;
    private final JwtUtils jwtUtils;

    /**
     * PATCH /api/drivers/status
     * Bật/tắt trạng thái online + cập nhật vị trí
     */
    @PatchMapping("/status")
    public ApiResource<Void> updateStatus(
            @RequestHeader("Authorization") String bearer,
            @RequestBody DriverStatusRequest request) {

        String driverId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        driverService.updateStatus(driverId, request);
        return ApiResource.ok(null, "SUCCESS");
    }

    /**
     * PATCH /api/drivers/location
     * Cập nhật vị trí realtime (gọi mỗi 10-30s)
     */
    @PatchMapping("/location")
    public ApiResource<Void> updateLocation(
            @RequestHeader("Authorization") String bearer,
            @RequestBody LocationUpdateRequest request) {

        String driverId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        driverService.updateLocation(driverId, request);
        return ApiResource.ok(null, "SUCCESS");
    }
    @GetMapping("/me")
    public ApiResource<DriverStatusResponse> getDriverMe(
            @RequestHeader("Authorization") String bearer) {
        String driverId = jwtUtils.getUserIdFromToken(bearer.substring(7));
        DriverStatusResponse response = driverService.getDriverStatus(driverId);
        return ApiResource.ok(response, "SUCCESS");
    }
    /**
     * GET /api/drivers/{driverId}/profile
     * Thông tin công khai của tài xế (dành cho khách hàng xem)
     * Không cần role DRIVER, chỉ cần đăng nhập
     */
    @GetMapping("/{driverId}/profile")
    public ApiResource<DriverPublicResponse> getDriverProfile(
            @PathVariable String driverId) {

        DriverPublicResponse response = driverService.getDriverPublicProfile(driverId);
        return ApiResource.ok(response, "SUCCESS");
    }
}
