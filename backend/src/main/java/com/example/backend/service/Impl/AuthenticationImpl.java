package com.example.backend.service.Impl;

import com.example.backend.dto.request.AuthRequest;
import com.example.backend.dto.request.GoogleAuthRequest;
import com.example.backend.dto.request.RefreshTokenRequest;
import com.example.backend.dto.request.UserRequest;
import com.example.backend.dto.response.AuthResponse;
import com.example.backend.dto.response.RefreshTokenResponse;
import com.example.backend.dto.response.UserResponse;
import com.example.backend.exception.ErrorCode;
import com.example.backend.exception.ErrorException;
import com.example.backend.mapper.UserMapper;
import com.example.backend.model.User;
import com.example.backend.repository.UserRepo;
import com.example.backend.security.CustomUserDetailsService;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.AuthenticationService;
import com.example.backend.service.RefreshTokenService;
import com.example.backend.enums.Role;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Map;

@Service
@Slf4j
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthenticationImpl implements AuthenticationService {
    UserRepo userRepository;
    PasswordEncoder passwordEncoder;
    UserMapper userMapper;
    JwtUtils jwtUtils;
    CustomUserDetailsService customUserDetailService;
    RefreshTokenService refreshTokenService;
    StringRedisTemplate redisTemplate;
    String REFRESH_TOKEN = "refresh_token:";


    @NonFinal
    @Value("${jwt.signerKey}")
    protected String SIGNER_KEY;
    @NonFinal
    @Value("${google.client-id}")
    protected String GOOGLE_CLIENT_ID;


    @Override
    public AuthResponse login(AuthRequest request) {
        User user = userRepository.findByEmail(request.getEmail()).orElseThrow(() -> new ErrorException(ErrorCode.USER_NOT_FOUND));
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ErrorException(ErrorCode.UNAUTHORIZED, "Sai mật khẩu");
        }
        String accessToken = jwtUtils.generateToken(user);
        String refreshToken = jwtUtils.generateRefreshToken(user);
        saveTokenToRedis(user, refreshToken);

        UserResponse userResponse = userMapper.toUserResponse(user);
        return AuthResponse.builder()
                .token(accessToken)
                .refreshToken(refreshToken)
                .user(userResponse)
                .build();
    }

    @Override
    public UserResponse register(UserRequest userRequest) {
        if (userRepository.existsByEmail(userRequest.getEmail())) {
            throw new ErrorException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        User user = userMapper.toUser(userRequest);


        user.setRole(Role.CUSTOMER.name());
        user.setPassword(passwordEncoder.encode(userRequest.getPassword()));
        user.setAvatarUrl("https://res.cloudinary.com/dpgaptofq/image/upload/v1760604889/anh-mac-dinh-ins_wkfufh.jpg");
        user.setCreatedAt(LocalDate.now().atStartOfDay());

        userRepository.save(user);
        return userMapper.toUserResponse(user);
    }


    @Override
    public void saveTokenToRedis(User user, String refresh_token) {
        Long expirationTime = jwtUtils.extractExpDate(refresh_token).getTime();
        Long now = System.currentTimeMillis();
        Long ttl = expirationTime - now;
        if (ttl > 0) {
            refreshTokenService.saveToken(REFRESH_TOKEN + user.getId(), refresh_token, ttl);
        }
    }

    @Override
    public void logout(String bearerToken) {
        try {
            String token = bearerToken.substring(7);
            String userId = jwtUtils.getUserIdFromToken(token);
            redisTemplate.delete(REFRESH_TOKEN + userId);
        } catch (Exception e) {
            log.error("Logout failed for userId", e);
            throw new RuntimeException("Cannot logout at the moment");
        }
    }

    @Override
    public RefreshTokenResponse refreshToken(RefreshTokenRequest tokenRefresh) {
        String username = jwtUtils.getUsernameFromToken(tokenRefresh.getRefreshToken());
        User user = userRepository.findByEmail(username)
                .orElseThrow(() -> new ErrorException(ErrorCode.USER_NOT_FOUND));
        UserDetails userDetails = customUserDetailService.loadUserByUsername(username);
        String refresh_token = refreshTokenService.getToken(REFRESH_TOKEN + user.getId());
        if (refresh_token == null || !jwtUtils.isTokenValid(refresh_token, userDetails)) {
            throw new ErrorException(ErrorCode.INVALID_TOKEN);
        }
        String new_access_token = jwtUtils.generateToken(user);
        return RefreshTokenResponse.builder()
                .token(new_access_token)
                .refreshToken(refresh_token)
                .name(user.getFullName())
                .username(user.getEmail())
                .build();
    }

    @Override
    public UserResponse getMe(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ErrorException(ErrorCode.NOT_FOUND, "User không tồn tại"));
        return UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .build();
    }

    @Override
    public AuthResponse loginWithGoogle(GoogleAuthRequest request) {
        // Xác thực token với Google
        Map<String, Object> googlePayload = verifyGoogleToken(request.getIdToken());

        String email     = (String) googlePayload.get("email");
        String name      = (String) googlePayload.get("name");
        String googleSub = (String) googlePayload.get("sub"); // Google user ID

        if (email == null) {
            throw new ErrorException(ErrorCode.INVALID, "Token Google không hợp lệ");
        }

        // Tìm user theo email, nếu chưa có thì tạo mới
        User user = userRepository.findByEmail(email).orElseGet(() -> {
            User newUser = User.builder()
                    .email(email)
                    .fullName(name != null ? name : email.split("@")[0])
                    .password(passwordEncoder.encode(googleSub)) // password random, user sẽ dùng Google để login
                    .role(Role.CUSTOMER.name())
                    .avatarUrl((String) googlePayload.get("picture"))
                    .isActive(true)
                    .createdAt(LocalDate.now().atStartOfDay())
                    .build();
            return userRepository.save(newUser);
        });

        // Tạo JWT như login thường
        String accessToken  = jwtUtils.generateToken(user);
        String refreshToken = jwtUtils.generateRefreshToken(user);
        saveTokenToRedis(user, refreshToken);

        return AuthResponse.builder()
                .token(accessToken)
                .refreshToken(refreshToken)
                .user(userMapper.toUserResponse(user))
                .build();
    }
    private Map<String, Object> verifyGoogleToken(String idToken) {
        try {
            org.springframework.web.client.RestTemplate restTemplate =
                    new org.springframework.web.client.RestTemplate();

            org.springframework.http.HttpHeaders headers =
                    new org.springframework.http.HttpHeaders();
            headers.setBearerAuth(idToken);

            org.springframework.http.HttpEntity<Void> entity =
                    new org.springframework.http.HttpEntity<>(headers);

            org.springframework.http.ResponseEntity<java.util.Map> response =
                    restTemplate.exchange(
                            "https://www.googleapis.com/oauth2/v3/userinfo",
                            org.springframework.http.HttpMethod.GET,
                            entity,
                            java.util.Map.class
                    );

            @SuppressWarnings("unchecked")
            Map<String, Object> payload = response.getBody();

            if (payload == null || payload.containsKey("error")) {
                throw new ErrorException(ErrorCode.INVALID, "Token Google không hợp lệ");
            }

            return payload;

        } catch (ErrorException e) {
            throw e;
        } catch (Exception e) {
            throw new ErrorException(ErrorCode.INVALID,
                    "Không thể xác thực với Google: " + e.getMessage());
        }
    }


}
