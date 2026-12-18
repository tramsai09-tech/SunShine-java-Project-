package com.sunshare.service;

import com.sunshare.dto.InsightDtos.NotificationResponse;
import com.sunshare.models.Notification;
import com.sunshare.models.User;
import com.sunshare.enums.NotificationType;
import com.sunshare.exception.ForbiddenOperationException;
import com.sunshare.exception.ResourceNotFoundException;
import com.sunshare.repository.NotificationRepository;
import com.sunshare.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing in-app user {@link Notification} creation, inbox pagination,
 * unread counts, and mark-as-read operations.
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Transactional
    public void notifyUser(User user, String message, NotificationType type) {
        Notification notification = Notification.builder()
                .user(user)
                .message(message)
                .notificationType(type)
                .read(false)
                .build();
        notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> getMyNotifications(Pageable pageable) {
        Long userId = SecurityUtils.getCurrentUser().getId();
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(n -> NotificationResponse.builder()
                        .id(n.getId())
                        .message(n.getMessage())
                        .notificationType(n.getNotificationType())
                        .read(n.isRead())
                        .createdAt(n.getCreatedAt())
                        .build());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount() {
        return notificationRepository.countByUserIdAndReadFalse(SecurityUtils.getCurrentUser().getId());
    }

    @Transactional
    public void markAsRead(Long notificationId) {
        Long currentUserId = SecurityUtils.getCurrentUser().getId();
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!notification.getUser().getId().equals(currentUserId)) {
            throw new ForbiddenOperationException("Cannot mark another user's notification");
        }
        notification.setRead(true);
        notificationRepository.save(notification);
    }
}
