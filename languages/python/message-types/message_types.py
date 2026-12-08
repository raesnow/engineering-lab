"""练习 TypedDict、Literal、列表类型和可空返回值。"""

from typing import Literal, TypedDict


class Message(TypedDict):
    role: Literal["system", "user", "assistant"]
    content: str


def last_user_message(messages: list[Message]) -> Message | None:
    """按列表顺序返回最后一条用户消息；不存在时返回 None。"""
    for message in reversed(messages):
        if message["role"] == "user":
            return message
    return None


if __name__ == "__main__":
    conversation: list[Message] = [
        {"role": "user", "content": "什么是类型标注？"},
        {"role": "assistant", "content": "它用来描述值的预期类型。"},
        {"role": "user", "content": "明白了，谢谢！"},
        {"role": "assistant", "content": "不客气。"},
    ]
    print(last_user_message(conversation))
