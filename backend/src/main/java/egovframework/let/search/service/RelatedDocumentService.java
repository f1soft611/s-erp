package egovframework.let.search.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.search.domain.model.RelatedDocumentsVO;

public interface RelatedDocumentService {
    RelatedDocumentsVO related(LoginVO user, String docType, long id) throws Exception;
}
