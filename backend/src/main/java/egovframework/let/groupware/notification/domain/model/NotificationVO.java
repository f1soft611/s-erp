package egovframework.let.groupware.notification.domain.model;

import java.time.LocalDateTime;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "사용자별 공통 알림")
public class NotificationVO {

    private Long notificationId;
    private String eventType;
    private String sourceType;
    private Long sourceId;
    private Long targetId;
    @Schema(description = "이동 대상 유형(영업 문서 댓글 알림의 ownerType, 그 외 null)", nullable = true)
    private String targetType;
    @Schema(description = "공유 일정 알림의 일정 날짜(yyyy-MM-dd). 삭제된 일정과 다른 알림은 null", nullable = true)
    private String targetDate;
    @Schema(description = "Works 방 알림이 글 하나를 가리킬 때의 글 ID. 그 외 null", nullable = true)
    private Long targetPostId;
    private String title;
    private String summary;
    private LocalDateTime createdAt;
    private LocalDateTime readAt;

    public Long getNotificationId() { return notificationId; }
    public void setNotificationId(Long notificationId) { this.notificationId = notificationId; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public Long getSourceId() { return sourceId; }
    public void setSourceId(Long sourceId) { this.sourceId = sourceId; }
    public Long getTargetId() { return targetId; }
    public void setTargetId(Long targetId) { this.targetId = targetId; }
    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public String getTargetDate() { return targetDate; }
    public void setTargetDate(String targetDate) { this.targetDate = targetDate; }
    public Long getTargetPostId() { return targetPostId; }
    public void setTargetPostId(Long targetPostId) { this.targetPostId = targetPostId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getReadAt() { return readAt; }
    public void setReadAt(LocalDateTime readAt) { this.readAt = readAt; }
}
