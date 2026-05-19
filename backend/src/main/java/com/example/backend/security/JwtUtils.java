package com.example.backend.security;

import com.example.backend.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.function.Function;

@Service
@RequiredArgsConstructor
public class JwtUtils {
    @Value("${jwt.signerKey}")
    private String SIGNER_KEY;
    @Value("${jwt.expirationAccessToken}")
    private long VALID_DURATION; //minute
    @Value("${jwt.expirationRefreshToken}")
    private long REFRESHABLE_DURATION; //minute
    private SecretKeySpec key;


    @PostConstruct
    private void init(){
        byte[] keyBytes = SIGNER_KEY.getBytes(StandardCharsets.UTF_8);
        this.key = new SecretKeySpec(keyBytes, "HmacSHA256");
    }
    public String generateToken(User user){
        String id = user.getId();
        String email = user.getEmail();
        String role = user.getRole();
        return generateToken(id,email,role);
    }

    public String generateToken(String id,String username, String role){

        return Jwts.builder()
                .setSubject(username)
                .claim("id",id)
                .claim("role", role)
                .claim("token_type", "access")
                .setIssuedAt(new Date())
                .setExpiration(new Date(Instant.now().plus(VALID_DURATION, ChronoUnit.HOURS).toEpochMilli()))
                .signWith(key)
                .compact();
    }

    public String generateRefreshToken(User user){
        String id = user.getId();
        String username = user.getEmail();
        String role = user.getRole();
        return generateRefreshToken(id,username,role);
    }
    public String generateRefreshToken(String id,String username, String role){
        Date now = new Date();
        return Jwts.builder()
                .setSubject(username)
                .claim("id",id)
                .claim("role", role)
                .claim("token_type", "refresh")
                .setIssuedAt(new Date(System.currentTimeMillis()))
                .setExpiration(new Date(Instant.now().plus(REFRESHABLE_DURATION, ChronoUnit.HOURS).toEpochMilli()))
                .signWith(key)
                .compact();
    }
    public String getUsernameFromToken(String token){
        return extractClaims(token, Claims::getSubject);
    }
    private <T> T extractClaims(String token, Function<Claims, T> claimsTFunction){
        return claimsTFunction.apply(
                Jwts.parserBuilder()
                        .setSigningKey(key)
                        .build()
                        .parseClaimsJws(token)
                        .getBody());
    }
    public String getRoleFromToken(String token){
        Claims claims = extractAllClaims(token);
        if (claims == null) return null;
        return claims.get("role", String.class);
    }

    public boolean isTokenValid(String token, UserDetails userDetails){
        final String username = getUsernameFromToken(token);
        return (username.equals(userDetails.getUsername()) && !isTokenExpired(token));
    }
    public boolean isTokenExpired(String token)
    {
        try {
            Claims claims = extractAllClaims(token);
            if(claims != null){
                return claims.getExpiration().before(new Date());
            }else {
                return true;
            }
        }catch (Exception e){
            return false;
        }
    }

    public Claims extractAllClaims(String token) {
        try {
            return Jwts.parserBuilder()
                    .setSigningKey(key)
                    .build()
                    .parseClaimsJws(token)
                    .getBody();
        }catch (ExpiredJwtException e){
            return null;
        }
    }

    public String getUserIdFromToken(String token){
        Claims claims = extractAllClaims(token);
        if (claims == null) return null;
        return claims.get("id", String.class);
    }
    public boolean isAccessToken(String token) {
        Claims claims = extractAllClaims(token);
        return claims != null && "access".equals(claims.get("token_type", String.class));
    }

    public boolean isRefreshToken(String token) {
        Claims claims = extractAllClaims(token);
        return claims != null && "refresh".equals(claims.get("token_type", String.class));
    }



    public Date extractExpDate(String token){
        return extractAllClaims(token).getExpiration();
    }

}