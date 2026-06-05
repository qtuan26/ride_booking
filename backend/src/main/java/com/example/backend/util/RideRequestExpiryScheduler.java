package com.example.backend.util;

import com.example.backend.enums.RideRequestStatus;
import com.example.backend.model.RideRequest;
import com.example.backend.repository.RideRequestRepo;
import com.example.backend.service.Impl.TripImpl;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.LocalDateTime;
import java.util.List;

@Component
@Slf4j
@RequiredArgsConstructor
public class RideRequestExpiryScheduler {

    private final RideRequestRepo rideRequestRepo;
    private final TripImpl tripService;

    // Thay vì quét TẤT CẢ các chuyến, chỉ đi tìm những Request nào đã hết hạn phản hồi
    @Scheduled(fixedDelay = 5000) // Khởi chạy mỗi 5 giây
    public void cleanExpiredRideRequests() {
        LocalDateTime now = LocalDateTime.now();

        // 1. Tìm tất cả các Request đang PENDING nhưng thời gian hiện tại đã vượt quá expiredAt
        List<RideRequest> expiredRequests = rideRequestRepo.findByStatusAndExpiredAtBefore(
                RideRequestStatus.PENDING.name(),
                now
        );

        for (RideRequest request : expiredRequests) {
            try {
                log.info("Scheduler: Phát hiện Request {} đã quá thời gian chờ từ tài xế!", request.getId());

                // 2. Chuyển trạng thái sang EXPIRED
                request.setStatus(RideRequestStatus.EXPIRED.name());
                rideRequestRepo.save(request);

                // 3. Kích hoạt luồng ném ngược Trip vào hàng đợi RabbitMQ để tìm người khác
                tripService.handleExpiredOrRejected(request);

            } catch (Exception e) {
                log.error("Lỗi khi xử lý hủy request hết hạn: " + request.getId(), e);
            }
        }
    }
}