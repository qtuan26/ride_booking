package com.example.backend.service.Impl;

import com.example.backend.dto.request.ChatMessageRequest;
import com.example.backend.dto.response.ChatMessageResponse;
import com.example.backend.enums.TripStatus;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.model.Message;
import com.example.backend.model.Trip;
import com.example.backend.model.User;
import com.example.backend.repository.MessageRepo;
import com.example.backend.repository.TripRepo;
import com.example.backend.repository.UserRepo;
import com.example.backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class ChatImpl implements ChatService {

    private final MessageRepo messageRepo;
    private final TripRepo tripRepo;
    private final UserRepo userRepo;
    private final SimpMessagingTemplate messagingTemplate;

    @Override
    public ChatMessageResponse sendMessage(String senderId, ChatMessageRequest req) {
        // Validate trip tồn tại và đang ở trạng thái cho phép chat
        Trip trip = tripRepo.findById(req.getTripId())
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "Chuyến không tồn tại"));

        if (!List.of(TripStatus.MATCHED.name(), TripStatus.IN_PROGRESS.name())
                .contains(trip.getStatus())) {
            throw new ErrorException(ErrorCode.INVALID, "Chuyến chưa được ghép hoặc đã kết thúc");
        }

        // Chỉ customer và driver của chuyến mới được chat
        boolean isCustomer = senderId.equals(trip.getCustomerId());
        boolean isDriver   = senderId.equals(trip.getDriverId());
        if (!isCustomer && !isDriver) {
            throw new ErrorException(ErrorCode.FORBIDDEN);
        }

        // Lấy tên người gửi
        User sender = userRepo.findById(senderId).orElse(null);
        String senderName = sender != null ? sender.getFullName() : "Unknown";
        String senderRole = isCustomer ? "CUSTOMER" : "DRIVER";

        // Lưu tin nhắn
        Message message = Message.builder()
                .tripId(req.getTripId())
                .senderId(senderId)
                .senderRole(senderRole)
                .senderName(senderName)
                .content(req.getContent().trim())
                .sentAt(LocalDateTime.now())
                .read(false)
                .build();

        messageRepo.save(message);

        ChatMessageResponse response = toResponse(message);

        // Broadcast đến cả 2 bên qua WebSocket
        messagingTemplate.convertAndSend("/topic/chat/" + req.getTripId(), response);
        log.info("Message sent in trip {} by {} ({})", req.getTripId(), senderName, senderRole);

        return response;
    }

    @Override
    public List<ChatMessageResponse> getHistory(String tripId, String requesterId) {
        // Kiểm tra quyền xem lịch sử
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND));

        boolean allowed = requesterId.equals(trip.getCustomerId())
                || requesterId.equals(trip.getDriverId());
        if (!allowed) throw new ErrorException(ErrorCode.FORBIDDEN);

        return messageRepo.findByTripIdOrderBySentAtAsc(tripId)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private ChatMessageResponse toResponse(Message m) {
        return ChatMessageResponse.builder()
                .id(m.getId())
                .tripId(m.getTripId())
                .senderId(m.getSenderId())
                .senderRole(m.getSenderRole())
                .senderName(m.getSenderName())
                .content(m.getContent())
                .sentAt(m.getSentAt())
                .read(m.isRead())
                .build();
    }
}