package com.simplypos.core.security;

import java.util.Optional;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Helper untuk mengecek role user yang sedang login.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static Optional<String> getCurrentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return Optional.empty();
        }
        return Optional.of(auth.getName());
    }

    public static boolean isSuperAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return false;
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_SUPER_ADMIN"));
    }

    public static boolean isOwner() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return false;
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_OWNER"));
    }

    public static boolean isSuperAdminOrOwner() {
        return isSuperAdmin() || isOwner();
    }

    /**
     * Menentukan storeId yang boleh diakses oleh user saat ini.
     * - SUPER_ADMIN / OWNER: bebas memilih storeId (atau null untuk semua cabang).
     * - Role cabang (ADMIN/CASHIER/STAFF): wajib terikat pada currentStoreId;
     *   jika requestedStoreId berbeda, akses ditolak.
     */
    public static Long resolveAccessibleStoreId(Long requestedStoreId, Long currentStoreId) {
        if (isSuperAdminOrOwner()) {
            return requestedStoreId != null ? requestedStoreId : currentStoreId;
        }
        if (currentStoreId == null) {
            throw new com.simplypos.modules.master.common.exception.BusinessException("error.store.context");
        }
        if (requestedStoreId != null && !requestedStoreId.equals(currentStoreId)) {
            throw new com.simplypos.modules.master.common.exception.BusinessException(
                    "Akses ditolak: Anda tidak memiliki izin mengakses cabang lain");
        }
        return currentStoreId;
    }

    public static boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return false;
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_ADMIN"));
    }

    public static boolean isCashier() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return false;
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_CASHIER"));
    }

    public static boolean isStaff() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return false;
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_STAFF"));
    }
}