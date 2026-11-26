package com.guardian.web.auth;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Đặt trước tham số kiểu {@link Customer} trong controller.
 * required = true  -> chưa đăng nhập sẽ trả 401.
 * required = false -> khách vãng lai nhận null.
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
public @interface CurrentCustomer {
    boolean required() default true;
}
