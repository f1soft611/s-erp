package egovframework.let.co.master.material.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 이미지 내용 조회 전용. 목록·응답 JSON에는 쓰지 않는다. */
@Getter
@Setter
public class MaterialImageContentVO {
    private String fileName;
    private String contentType;
    private Integer fileSize;
    private byte[] imageData;
}
