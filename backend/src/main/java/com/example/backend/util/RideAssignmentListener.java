package com.example.backend.util;

import com.example.backend.config.RabbitMQConfig;
import com.example.backend.dto.request.RideAssignmentMessage;
import com.example.backend.model.Trip;
import com.example.backend.enums.TripStatus;
import com.example.backend.repository.TripRepo;
import com.example.backend.service.Impl.TripImpl;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import java.util.Map;

@Component
@Slf4j
@RequiredArgsConstructor
public class RideAssignmentListener {

    private final TripImpl tripService; // Gọi trực tiếp đến bean xử lý của bạn
    private final TripRepo tripRepo;
    private final SimpMessagingTemplate messagingTemplate;

    // Annotation này biến hàm bên dưới thành một Worker lắng nghe ngầm liên tục vào Queue
    @RabbitListener(queues = RabbitMQConfig.RIDE_ASSIGNMENT_QUEUE)
    public void processRideAssignment(RideAssignmentMessage message) {
        log.info("Worker picked up assignment for trip: {}", message.getTripId());

        try {
            boolean sent = tripService.assignNextDriver(
                    message.getTripId(),
                    message.getExcludedDriverIds()
            );

            if (!sent) {
                // Không còn tài xế → cancel hẳn
                cancelTripNoDriver(message.getTripId());
            }

        } catch (Exception e) {
            log.error("Lỗi xử lý assignment trip {}: {}", message.getTripId(), e.getMessage());
            // Throw để RabbitMQ biết cần retry (theo config retry ở trên)
            throw new RuntimeException("Assignment failed, will retry", e);
        }
    }

    private void cancelTripNoDriver(String tripId) {
        tripRepo.findById(tripId).ifPresent(trip -> {
            if (!TripStatus.SEARCHING.name().equals(trip.getStatus())) return;

            trip.setStatus(TripStatus.CANCELLED.name());
            tripRepo.save(trip);

            messagingTemplate.convertAndSend(
                    "/topic/customer/" + trip.getCustomerId(),
                    Map.of(
                            "type",    "CANCELLED",
                            "tripId",  tripId,
                            "message", "Không tìm thấy tài xế khả dụng quanh khu vực của bạn."
                    )
            );
            log.info("Trip {} cancelled — no drivers available", tripId);
        });
    }
}
