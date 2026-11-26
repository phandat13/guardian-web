package com.guardian.web.auth;

import com.guardian.web.common.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/** Đọc header "Authorization: Bearer <token>" và trả về Customer tương ứng. */
@Component
@RequiredArgsConstructor
public class CurrentCustomerResolver implements HandlerMethodArgumentResolver {

    private final AuthService authService;

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.hasParameterAnnotation(CurrentCustomer.class)
                && parameter.getParameterType().equals(Customer.class);
    }

    @Override
    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mav,
                                  NativeWebRequest request, WebDataBinderFactory binderFactory) {
        String header = request.getHeader("Authorization");
        Customer customer = null;
        if (header != null && header.startsWith("Bearer ")) {
            customer = authService.findByToken(header.substring(7).trim()).orElse(null);
        }
        CurrentCustomer ann = parameter.getParameterAnnotation(CurrentCustomer.class);
        if (customer == null && ann != null && ann.required()) {
            throw ApiException.unauthorized();
        }
        return customer;
    }
}
