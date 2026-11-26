package com.guardian.web.routine;

import com.guardian.web.auth.Customer;
import com.guardian.web.auth.CustomerRepository;
import com.guardian.web.catalog.*;
import com.guardian.web.common.ApiException;
import com.guardian.web.routine.RoutineDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Routine sáng/tối: khung bước cố định, khách tự chọn sản phẩm cho từng bước
 * (chọn từ trợ lý tư vấn hoặc từ sản phẩm đang dùng). Đăng nhập để lưu.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RoutineService {

    private record Template(ProductCategory category, String label, String hint) {}

    private static final Map<RoutinePeriod, List<Template>> TEMPLATE = Map.of(
            RoutinePeriod.MORNING, List.of(
                    new Template(ProductCategory.CLEANSER, "Làm sạch", "Chọn sữa rửa mặt bạn đang dùng"),
                    new Template(ProductCategory.MOISTURIZER, "Dưỡng ẩm", "Dùng sản phẩm bạn đã có, nếu phù hợp"),
                    new Template(ProductCategory.SUNSCREEN, "Chống nắng", "Xem hướng dẫn trên nhãn sản phẩm")),
            RoutinePeriod.EVENING, List.of(
                    new Template(ProductCategory.CLEANSER, "Làm sạch", "Chọn sữa rửa mặt bạn đang dùng"),
                    new Template(ProductCategory.SERUM, "Đặc trị (tùy chọn)", "Có thể bỏ qua nếu da đang ổn"),
                    new Template(ProductCategory.MOISTURIZER, "Dưỡng ẩm", "Dùng sản phẩm bạn đã có, nếu phù hợp")));

    private final RoutineStepRepository stepRepo;
    private final ProductRepository productRepo;
    private final ProductService productService;
    private final CustomerRepository customerRepo;

    @Transactional(readOnly = true)
    public RoutineDto get(Customer customer) {
        List<RoutineStep> saved = customer == null ? List.of() : stepRepo.findByCustomerId(customer.getId());
        Map<String, Product> chosen = new HashMap<>();
        saved.forEach(s -> { if (s.getProduct() != null) chosen.put(key(s.getPeriod(), s.getStepCategory()), s.getProduct()); });
        return new RoutineDto(!saved.isEmpty(), build(RoutinePeriod.MORNING, chosen), build(RoutinePeriod.EVENING, chosen));
    }

    public RoutineDto save(Customer customer, SaveRoutine req) {
        stepRepo.deleteByCustomerId(customer.getId());
        stepRepo.flush();
        Customer ref = customerRepo.getReferenceById(customer.getId());
        for (SaveStep s : req.steps()) {
            ProductCategory cat = ProductService.parseCategory(s.category());
            List<Template> tpl = TEMPLATE.get(s.period());
            int order = -1;
            for (int i = 0; i < tpl.size(); i++) if (tpl.get(i).category() == cat) order = i + 1;
            if (order < 0) throw ApiException.badRequest("INVALID_STEP", "Bước " + cat + " không có trong routine " + s.period());

            RoutineStep step = new RoutineStep();
            step.setCustomer(ref);
            step.setPeriod(s.period());
            step.setStepOrder(order);
            step.setStepCategory(cat);
            if (s.productId() != null) {
                Product p = productRepo.findById(s.productId()).orElseThrow(() -> ApiException.notFound("Sản phẩm"));
                if (p.getCategory() != cat)
                    throw ApiException.badRequest("CATEGORY_MISMATCH", p.getName() + " không thuộc bước " + cat.getLabel());
                step.setProduct(p);
            }
            stepRepo.save(step);
        }
        return get(customer);
    }

    public void clear(Customer customer) {
        stepRepo.deleteByCustomerId(customer.getId());
    }

    private List<StepDto> build(RoutinePeriod period, Map<String, Product> chosen) {
        List<Template> tpl = TEMPLATE.get(period);
        List<StepDto> out = new ArrayList<>();
        for (int i = 0; i < tpl.size(); i++) {
            Template t = tpl.get(i);
            Product p = chosen.get(key(period, t.category()));
            out.add(new StepDto(period, i + 1, t.category().name(), t.label(), t.hint(),
                    p == null ? null : productService.toCards(List.of(p), null).get(0)));
        }
        return out;
    }

    private static String key(RoutinePeriod p, ProductCategory c) { return p + ":" + c; }
}
