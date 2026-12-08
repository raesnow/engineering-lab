import pytest

from message_types import Message, last_user_message


@pytest.mark.parametrize(
    ("messages", "expected"),
    [
        ([], None),
        ([{"role": "system", "content": "你是助手。"},
          {"role": "assistant", "content": "你好。"}], None),
        ([{"role": "user", "content": "你好。"}],
         {"role": "user", "content": "你好。"}),
        ([{"role": "user", "content": "第一条"},
          {"role": "user", "content": "最后一条"},
          {"role": "assistant", "content": "收到。"}],
         {"role": "user", "content": "最后一条"}),
        ([{"role": "user", "content": ""}],
         {"role": "user", "content": ""}),
    ],
)
def test_last_user_message(
    messages: list[Message], expected: Message | None
) -> None:
    before = [message.copy() for message in messages]
    assert last_user_message(messages) == expected
    assert messages == before
