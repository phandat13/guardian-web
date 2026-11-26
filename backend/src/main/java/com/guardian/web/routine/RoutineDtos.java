package com.guardian.web.routine;

import com.guardian.web.catalog.CatalogDtos.ProductCard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class RoutineDtos {
    private RoutineDtos() {}

    public record StepDto(RoutinePeriod period, int order, String category, String label, String hint,
                          ProductCard product) {}

    public record RoutineDto(boolean saved, List<StepDto> morning, List<StepDto> evening) {}

    public record SaveStep(@NotNull RoutinePeriod period, @NotNull String category, Long productId) {}

    public record SaveRoutine(@NotNull @Valid List<SaveStep> steps) {}
}
