package com.sunshare.service;

import com.sunshare.dto.InsightDtos.ForecastPoint;
import com.sunshare.dto.InsightDtos.ForecastResponse;
import com.sunshare.dto.InsightDtos.MonthlyTrendPoint;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Client service that delegates energy production/consumption forecasting
 * to the external Python FastAPI prediction microservice.
 */
@Service
@Slf4j
public class PredictionClientService {

    private final RestClient restClient;
    private final String serviceUrl;

    public PredictionClientService(@Value("${sunshare.prediction.service-url:http://localhost:8000}") String serviceUrl) {
        this.serviceUrl = serviceUrl;
        this.restClient = RestClient.create();
    }

    public ForecastResponse predict(String scope, List<MonthlyTrendPoint> history, int horizonMonths) {
        return predict(scope, history, horizonMonths, null, null, null);
    }

    public ForecastResponse predict(
            String scope,
            List<MonthlyTrendPoint> history,
            int horizonMonths,
            String location,
            Double capacityKw,
            Integer residenceCount) {
        Map<String, Object> payload = new java.util.HashMap<>();
        payload.put("scope", scope);
        payload.put("history", history);
        payload.put("horizonMonths", horizonMonths);
        if (location != null && !location.isBlank()) payload.put("location", location);
        if (capacityKw != null) payload.put("capacityKw", capacityKw);
        if (residenceCount != null) payload.put("residenceCount", residenceCount);

        try {
            ForecastResponse response = restClient.post()
                    .uri(serviceUrl + "/predict")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(ForecastResponse.class);
            if (response != null) {
                return response;
            }
        } catch (Exception ex) {
            log.warn("Python prediction microservice unavailable at {}: {}. Using fallback average.", serviceUrl, ex.getMessage());
        }

        return buildFallbackForecast(scope, history, horizonMonths);
    }

    private ForecastResponse buildFallbackForecast(String scope, List<MonthlyTrendPoint> history, int horizonMonths) {
        BigDecimal genAvg = BigDecimal.ZERO;
        BigDecimal consAvg = BigDecimal.ZERO;
        if (!history.isEmpty()) {
            genAvg = history.stream().map(MonthlyTrendPoint::getGenerationKwh)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .divide(BigDecimal.valueOf(history.size()), 2, java.math.RoundingMode.HALF_UP);
            consAvg = history.stream().map(MonthlyTrendPoint::getConsumptionKwh)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .divide(BigDecimal.valueOf(history.size()), 2, java.math.RoundingMode.HALF_UP);
        }

        YearMonth ym = history.isEmpty() ? YearMonth.now() : YearMonth.parse(history.get(history.size() - 1).getMonth());
        List<ForecastPoint> points = new ArrayList<>();
        for (int i = 1; i <= horizonMonths; i++) {
            points.add(ForecastPoint.builder()
                    .month(ym.plusMonths(i).toString())
                    .predictedGenerationKwh(genAvg)
                    .predictedConsumptionKwh(consAvg)
                    .estimatedNetBalanceKwh(genAvg.subtract(consAvg))
                    .build());
        }
        return ForecastResponse.builder()
                .scope(scope)
                .method("Java Fallback Simple Average (Python service offline)")
                .disclaimer("Estimated values based on historical APPROVED readings.")
                .forecasts(points)
                .build();
    }
}
