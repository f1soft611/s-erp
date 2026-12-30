package egovframework.let.groupware.todo.controller;

import java.util.Collections;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.todo.domain.model.TodoOrderVO;
import egovframework.let.groupware.todo.domain.model.TodoSaveVO;
import egovframework.let.groupware.todo.service.TodoService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/groupware/todos")
@Tag(name = "Todo", description = "본인 전용 할 일")
@SecurityRequirement(name = "Authorization")
public class TodoApiController {
    private final TodoService service;
    private final ResultVoHelper resultVoHelper;

    @GetMapping
    public ResultVO board(@AuthenticationPrincipal LoginVO user, @RequestParam String today) throws Exception {
        return item(service.board(user, today));
    }

    @GetMapping("/completed")
    public ResultVO completed(@AuthenticationPrincipal LoginVO user, @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int size) throws Exception {
        return item(service.completed(user, page, size));
    }

    @GetMapping("/calendar")
    public ResultVO calendar(@AuthenticationPrincipal LoginVO user, @RequestParam String from,
            @RequestParam String to) throws Exception {
        return item(service.calendar(user, from, to));
    }

    @GetMapping("/search")
    public ResultVO search(@AuthenticationPrincipal LoginVO user, @RequestParam String keyword) throws Exception {
        return item(service.search(user, keyword));
    }

    @GetMapping("/{todoId:\\d+}")
    public ResultVO detail(@AuthenticationPrincipal LoginVO user, @PathVariable long todoId) throws Exception {
        return item(service.detail(user, todoId));
    }

    @PostMapping
    public ResultVO create(@AuthenticationPrincipal LoginVO user, @RequestBody TodoSaveVO input) throws Exception {
        return item(service.create(user, input));
    }

    @PutMapping("/{todoId:\\d+}")
    public ResultVO update(@AuthenticationPrincipal LoginVO user, @PathVariable long todoId,
            @RequestBody TodoSaveVO input) throws Exception {
        return item(service.update(user, todoId, input));
    }

    @PutMapping("/{todoId:\\d+}/done")
    public ResultVO done(@AuthenticationPrincipal LoginVO user, @PathVariable long todoId,
            @RequestBody Map<String, Boolean> body) throws Exception {
        service.setDone(user, todoId, Boolean.TRUE.equals(body.get("done")));
        return item(todoId);
    }

    @PutMapping("/order")
    public ResultVO order(@AuthenticationPrincipal LoginVO user, @RequestBody TodoOrderVO input) throws Exception {
        service.order(user, input);
        return item(0);
    }

    @DeleteMapping("/{todoId:\\d+}")
    public ResultVO delete(@AuthenticationPrincipal LoginVO user, @PathVariable long todoId) throws Exception {
        service.delete(user, todoId);
        return item(todoId);
    }

    @PostMapping("/lists")
    public ResultVO createList(@AuthenticationPrincipal LoginVO user, @RequestBody Map<String, String> body)
            throws Exception {
        return item(service.saveList(user, null, body.get("name"), body.get("color")));
    }

    @PutMapping("/lists/{listId:\\d+}")
    public ResultVO updateList(@AuthenticationPrincipal LoginVO user, @PathVariable long listId,
            @RequestBody Map<String, String> body) throws Exception {
        return item(service.saveList(user, listId, body.get("name"), body.get("color")));
    }

    @DeleteMapping("/lists/{listId:\\d+}")
    public ResultVO deleteList(@AuthenticationPrincipal LoginVO user, @PathVariable long listId) throws Exception {
        service.deleteList(user, listId);
        return item(listId);
    }

    @PostMapping("/labels")
    public ResultVO createLabel(@AuthenticationPrincipal LoginVO user, @RequestBody Map<String, String> body)
            throws Exception {
        return item(service.saveLabel(user, null, body.get("name")));
    }

    @PutMapping("/labels/{labelId:\\d+}")
    public ResultVO updateLabel(@AuthenticationPrincipal LoginVO user, @PathVariable long labelId,
            @RequestBody Map<String, String> body) throws Exception {
        return item(service.saveLabel(user, labelId, body.get("name")));
    }

    @DeleteMapping("/labels/{labelId:\\d+}")
    public ResultVO deleteLabel(@AuthenticationPrincipal LoginVO user, @PathVariable long labelId) throws Exception {
        service.deleteLabel(user, labelId);
        return item(labelId);
    }

    private ResultVO item(Object value) {
        return resultVoHelper.buildFromMap(Collections.singletonMap("item", value), ResponseCode.SUCCESS);
    }
}
