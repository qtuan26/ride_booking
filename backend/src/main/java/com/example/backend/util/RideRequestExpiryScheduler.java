package com.example.backend.util;

import com.example.backend.enums.RideRequestStatus;
import com.example.backend.enums.TripStatus;
import com.example.backend.model.RideRequest;
import com.example.backend.model.Trip;
import com.example.backend.repository.RideRequestRepo;
import com.example.backend.repository.TripRepo;
import com.example.backend.service.Impl.TripImpl;
import com.example.backend.service.TripService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@Slf4j
@RequiredArgsConstructor
public class RideRequestExpiryScheduler {

    private final TripRepo tripRepo;
    private final RideRequestRepo rideRequestRepo;
    private final TripImpl tripService; // Inject chính service của bạn vào đây

    // Chạy mỗi 5 giây một lần để tìm tài xế cho TẤT CẢ các chuyến đang đợi
    @Scheduled(fixedDelay = 5000)
    public void dispatchSearchingTrips() {
        // 1. Tìm tất cả các trip đang ở trạng thái SEARCHING xếp theo thời gian xa nhất (cũ nhất xử lý trước)
        List<Trip> searchingTrips = tripRepo.findByStatusOrderByCreatedAtAsc(TripStatus.SEARCHING.name());

        for (Trip trip : searchingTrips) {
            try {
                // 2. Kiểm tra xem trip này hiện tại ĐANG CÓ request nào ở trạng thái PENDING gửi đi chưa
                boolean hasPendingRequest = rideRequestRepo.existsByTripIdAndStatus(trip.getId(), RideRequestStatus.PENDING.name());

                // Nếu chưa có request nào pending (hoặc request trước đó vừa bị từ chối/hết hạn)
                if (!hasPendingRequest) {
                    log.info("Scheduler: Phát hiện chuyến trống {}, đang tìm tài xế tiếp theo...", trip.getId());

                    // Lấy danh sách các tài xế đã từng thử qua cho chuyến này để loại trừ
                    Set<String> triedDriverIds = rideRequestRepo.findByTripId(trip.getId())
                            .stream()
                            .map(RideRequest::getDriverId)
                            .collect(Collectors.toSet());

                    // Tìm tài xế tiếp theo
                    boolean sent = tripService.assignNextDriver(trip.getId(), triedDriverIds);

                    // Nếu đã vét sạch vùng bán kính mà không tìm được tài xế nào
                    if (!sent) {
                        trip.setStatus(TripStatus.CANCELLED.name());
                        tripRepo.save(trip);
                        // notifyCustomerSimple...
                        log.info("Scheduler: Không còn tài xế nào cho chuyến {}", trip.getId());
                    }
                }
            } catch (Exception e) {
                log.error("Lỗi khi xử lý dispatch cho trip: " + trip.getId(), e);
            }
        }
    }
}