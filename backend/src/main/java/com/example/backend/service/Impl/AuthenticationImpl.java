package com.example.backend.service.Impl;

import com.example.backend.dto.request.AuthRequest;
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
import java.util.HashSet;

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



    @Override
    public AuthResponse login(AuthRequest request) {
        User user = userRepository.findByEmail(request.getEmail()).orElseThrow(() -> new ErrorException(ErrorCode.USER_NOT_FOUND));
        if(!passwordEncoder.matches(request.getPassword(), user.getPassword())){
            throw new ErrorException(ErrorCode.UNAUTHORIZED,"Sai mật khẩu");
        }
        String accessToken = jwtUtils.generateToken(user);
        String refreshToken = jwtUtils.generateRefreshToken(user);
        saveTokenToRedis(user,refreshToken);

        UserResponse userResponse = userMapper.toUserResponse(user);
        return AuthResponse.builder()
                .token(accessToken)
                .refreshToken(refreshToken)
                .user(userResponse)
                .build();
    }

    @Override
    public UserResponse register(UserRequest userRequest) {
        if(userRepository.existsByEmail(userRequest.getEmail())){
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
        if(refresh_token == null || !jwtUtils.isTokenValid(refresh_token,userDetails)) {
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
}
