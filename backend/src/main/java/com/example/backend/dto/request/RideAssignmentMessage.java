package com.example.backend.dto.request;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.io.Serializable;
import java.util.Set;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RideAssignmentMessage implements Serializable {
    private static final long serialVersionUID = 1L;

    private String tripId;
    private Set<String> excludedDriverIds; // Danh sách tài xế đã tạch
}
