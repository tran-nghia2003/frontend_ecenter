import React, { useState, useEffect, useRef } from "react";
import {
  Layout,
  List,
  Input,
  Button,
  Avatar,
  Badge,
  Card,
  Typography,
  Space,
  Empty,
  Spin,
} from "antd";
import { SendOutlined, UserOutlined } from "@ant-design/icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { chatApi } from "../../services/api";
import { socketService } from "../../services/socket";
import { useAuth, usePermissions } from "../../stores/authStore";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/vi";
import {
  parseVietnamTimestamp,
  formatVietnamTimestampFull,
} from "../../utils/timestamp.util";

dayjs.extend(relativeTime);
dayjs.locale("vi");

const { Content, Sider } = Layout;
const { TextArea } = Input;
const { Text } = Typography;

type ChatMessage = {
  chat_id: number;
  user_id: number | null;
  sender: "student" | "teacher" | "ai";
  message: string;
  read_by_student: boolean;
  read_by_teacher: boolean;
  read_at: string | null;
  created_at: string;
  users: {
    user_id: number;
    full_name: string;
    avatar_url: string | null;
  } | null;
};

type UserWithMessages = {
  user_id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  unread_count: number;
  last_message: {
    message: string;
    created_at: string;
    sender: string;
  } | null;
};

const ChatManagementPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const queryClient = useQueryClient();

  const canManage = isAdmin || permissions.canManageChat;

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [typing, setTyping] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [hoveredMessageId, setHoveredMessageId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markAsReadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Fetch users with messages (no polling - will be updated via WebSocket)
  const {
    data: usersData,
    isLoading: usersLoading,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ["chat-users"],
    queryFn: () => chatApi.getUsersWithMessages(),
    enabled: canManage,
  });

  // Fetch chat history for selected user (no polling - will be updated via WebSocket)
  const {
    data: messagesData,
    isLoading: messagesLoading,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ["chat-history", selectedUserId],
    queryFn: () =>
      chatApi.getChatHistory({ userId: selectedUserId || undefined }),
    enabled: canManage && selectedUserId !== null,
  });

  // Mark all messages as read when selecting a user
  const markAllAsReadMutation = useMutation({
    mutationFn: ({
      readerType,
      userId,
    }: {
      readerType: "student" | "teacher";
      userId?: number;
    }) => chatApi.markAllAsRead(readerType, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-users"] });
      queryClient.invalidateQueries({
        queryKey: ["chat-history", selectedUserId],
      });
    },
  });

  // WebSocket connection and event listeners
  useEffect(() => {
    if (!canManage) return;

    const token = localStorage.getItem("access_token");
    if (!token) return;

    // Connect to WebSocket
    const socket = socketService.connect(token);

    // Listen for new messages
    const handleNewMessage = (newMessage: ChatMessage) => {
      // Only add message if it's for the currently selected user
      if (selectedUserId && newMessage.user_id === selectedUserId) {
        queryClient.setQueryData(
          ["chat-history", selectedUserId],
          (old: ChatMessage[] = []) => {
            // Check if message already exists (by chat_id from database)
            // This prevents duplicate when message:new is received multiple times
            if (old.some((msg) => msg.chat_id === newMessage.chat_id)) {
              return old; // Already exists, don't add again
            }

            // Add new message
            return [...old, newMessage];
          }
        );
        setTimeout(() => scrollToBottom(), 100);

        // Tự động đánh dấu đã đọc khi đang xem chat
        // Nếu tin nhắn từ học viên và chưa đọc bởi giáo viên
        if (newMessage.sender === "student" && !newMessage.read_by_teacher) {
          // Clear existing timeout
          if (markAsReadTimeoutRef.current) {
            clearTimeout(markAsReadTimeoutRef.current);
          }

          // Debounce: Đợi 500ms rồi mark all as read (tránh mark quá nhiều lần)
          markAsReadTimeoutRef.current = setTimeout(() => {
            // Mark all messages as read for this user
            socketService.emit("messages:read-all", {
              userId: selectedUserId,
              readerType: "teacher",
            });
          }, 500);
        }
      }
      // Always refresh users list when new message arrives
      refetchUsers();
    };

    // Listen for users list update
    const handleUsersUpdated = () => {
      refetchUsers();
    };

    // Listen for typing indicators
    const handleTypingStart = (data: { userId: number }) => {
      if (data.userId === selectedUserId) {
        setIsTyping(true);
      }
    };

    const handleTypingStop = (data: { userId: number }) => {
      if (data.userId === selectedUserId) {
        setIsTyping(false);
      }
    };

    // Listen for message read status updates
    const handleMessageRead = (data: {
      messageId: number;
      message: ChatMessage;
    }) => {
      if (selectedUserId) {
        queryClient.setQueryData(
          ["chat-history", selectedUserId],
          (old: ChatMessage[] = []) => {
            return old.map((msg) =>
              msg.chat_id === data.messageId ? { ...msg, ...data.message } : msg
            );
          }
        );
      }
    };

    const handleMessagesReadAll = () => {
      refetchUsers();
      if (selectedUserId) {
        refetchMessages();
      }
    };

    // Register event listeners
    socket.on("message:new", handleNewMessage);
    socket.on("users:updated", handleUsersUpdated);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);
    socket.on("message:read", handleMessageRead);
    socket.on("messages:read-all", handleMessagesReadAll);

    // Cleanup on unmount
    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("users:updated", handleUsersUpdated);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      socket.off("message:read", handleMessageRead);
      socket.off("messages:read-all", handleMessagesReadAll);

      // Clear mark as read timeout
      if (markAsReadTimeoutRef.current) {
        clearTimeout(markAsReadTimeoutRef.current);
      }
    };
  }, [canManage, selectedUserId, queryClient, refetchUsers, refetchMessages]);

  useEffect(() => {
    if (selectedUserId) {
      // Mark all messages as read for teacher when opening chat with this user
      markAllAsReadMutation.mutate({
        readerType: "teacher",
        userId: selectedUserId,
      });
    }

    // Cleanup: Clear mark as read timeout when changing user
    return () => {
      if (markAsReadTimeoutRef.current) {
        clearTimeout(markAsReadTimeoutRef.current);
        markAsReadTimeoutRef.current = null;
      }
    };
  }, [selectedUserId]);

  // Tự động đánh dấu đã đọc khi đang xem chat
  useEffect(() => {
    if (!selectedUserId || !messagesData) return;

    // Check xem có tin nhắn chưa đọc không
    const messagesArray = Array.isArray(messagesData) ? messagesData : [];
    const hasUnreadMessages = messagesArray.some(
      (msg: ChatMessage) => msg.sender === "student" && !msg.read_by_teacher
    );

    if (hasUnreadMessages) {
      // Clear existing timeout
      if (markAsReadTimeoutRef.current) {
        clearTimeout(markAsReadTimeoutRef.current);
      }

      // Debounce: Đợi 1 giây rồi mark all as read
      // Điều này đảm bảo khi giáo viên đang xem chat, tin nhắn sẽ tự động được đánh dấu đã đọc
      markAsReadTimeoutRef.current = setTimeout(() => {
        socketService.emit("messages:read-all", {
          userId: selectedUserId,
          readerType: "teacher",
        });
      }, 1000);
    }

    // Cleanup
    return () => {
      if (markAsReadTimeoutRef.current) {
        clearTimeout(markAsReadTimeoutRef.current);
        markAsReadTimeoutRef.current = null;
      }
    };
  }, [selectedUserId, messagesData]);

  // Send message via WebSocket
  const sendMessageMutation = useMutation({
    mutationFn: (data: {
      user_id: number;
      sender: "student" | "teacher" | "ai";
      message: string;
    }) => {
      // Send via WebSocket only
      // Backend will save to DB and trigger NOTIFY
      // ChatDbListenerService will emit message:new to all connected clients
      socketService.emit("message:send", data);
      // Return a promise that resolves immediately
      // The actual message will come via WebSocket message:new event
      return Promise.resolve();
    },
    onSuccess: () => {
      // KHÔNG dùng optimistic update nữa
      // Chỉ đợi message:new từ server để tránh duplicate
      // Tin nhắn sẽ hiển thị ngay khi nhận message:new từ ChatDbListenerService

      setMessage("");
      setTyping(false);
      // Stop typing indicator
      if (selectedUserId) {
        socketService.emit("typing:stop", { userId: selectedUserId });
      }
      // Clear typing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    },
    onError: () => {
      setTyping(false);
      if (selectedUserId) {
        socketService.emit("typing:stop", { userId: selectedUserId });
      }
    },
  });

  // Handle typing indicator
  const handleMessageChange = (value: string) => {
    setMessage(value);
    if (!selectedUserId) return;

    // Emit typing start
    socketService.emit("typing:start", { userId: selectedUserId });

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing after 2 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      socketService.emit("typing:stop", { userId: selectedUserId });
    }, 2000);
  };

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const arr: ChatMessage[] = (messagesData as any) || [];
    if (arr.length > 0) {
      scrollToBottom();
    }
  }, [messagesData]);

  // eslint-disable-next-line react-hooks/exhaustive-deps

  const handleSendMessage = () => {
    if (!message.trim() || !selectedUserId || typing) return;

    // Prevent double submit
    if (typing) return;

    setTyping(true);
    const messageToSend = message.trim();

    sendMessageMutation.mutate({
      user_id: selectedUserId,
      sender: "teacher",
      message: messageToSend,
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getMessageStyle = (sender: string) => {
    if (sender === "student") {
      return {
        background:
          "linear-gradient(135deg, rgba(240, 249, 255, 1) 0%, rgba(224, 242, 254, 1) 100%)",
        color: "#0b1120",
        marginLeft: 0,
        marginRight: "auto",
        maxWidth: "70%",
        borderRadius: 16,
        boxShadow: "0 2px 6px rgba(15, 23, 42, 0.06)",
      };
    }
    if (sender === "ai") {
      return {
        background:
          "linear-gradient(135deg, rgba(22, 163, 74, 1) 0%, rgba(34, 197, 94, 1) 100%)",
        color: "#fff",
        marginLeft: "auto",
        marginRight: 0,
        maxWidth: "70%",
        borderRadius: 16,
        boxShadow: "0 2px 8px rgba(22, 163, 74, 0.35)",
      };
    }
    // teacher
    return {
      background:
        "linear-gradient(135deg, rgba(37, 99, 235, 1) 0%, rgba(59, 130, 246, 1) 100%)",
      color: "#fff",
      marginLeft: "auto",
      marginRight: 0,
      maxWidth: "70%",
      borderRadius: 16,
      boxShadow: "0 2px 8px rgba(37, 99, 235, 0.35)",
    };
  };

  const users: UserWithMessages[] = (usersData as any) || [];
  const selectedUser = users.find((u) => u.user_id === selectedUserId);
  const messages: ChatMessage[] = (messagesData as any) || [];

  if (!canManage) {
    return (
      <Card>
        <Empty description="Bạn không có quyền truy cập chức năng này" />
      </Card>
    );
  }

  return (
    <Layout
      style={{
        height: "calc(100vh - 64px)",
        background:
          "radial-gradient(circle at top left, #e0f2fe 0, #f9fafb 40%, #e5e7eb 100%)",
      }}
    >
      <Sider
        width={320}
        style={{
          background: "linear-gradient(180deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
          borderRight: "1px solid rgba(148, 163, 184, 0.1)",
          boxShadow: "4px 0 20px rgba(0, 0, 0, 0.3)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Decorative gradient overlay */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "200px",
            background: "linear-gradient(180deg, rgba(59, 130, 246, 0.1) 0%, transparent 100%)",
            pointerEvents: "none",
          }}
        />
        
        <div
          style={{
            padding: "20px 18px",
            borderBottom: "1px solid rgba(148, 163, 184, 0.15)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 1,
            background: "rgba(15, 23, 42, 0.5)",
            backdropFilter: "blur(10px)",
          }}
        >
          <div>
            <div style={{ fontSize: 18, fontWeight: 600, color: "#ffffff", display: "block", marginBottom: 4 }}>
              Danh sách hội thoại
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1", lineHeight: 1.4 }}>
              Quản lý trao đổi giữa trung tâm và học viên
            </div>
          </div>
        </div>
        {usersLoading ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <Spin size="large" style={{ color: "#ffffff" }} />
          </div>
        ) : users && users.length > 0 ? (
          <div
            style={{
              overflowY: "auto",
              height: "calc(100vh - 140px)",
              padding: "8px 0",
            }}
            className="custom-scrollbar"
          >
          <List
            dataSource={users}
              style={{ padding: 0 }}
              renderItem={(user: UserWithMessages) => {
                const isSelected = selectedUserId === user.user_id;
                return (
              <List.Item
                style={{
                      padding: "14px 16px",
                      margin: "4px 8px",
                  cursor: "pointer",
                      borderBottom: "1px solid rgba(148, 163, 184, 0.08)",
                      backgroundColor: isSelected
                        ? "rgba(59, 130, 246, 0.15)"
                        : "transparent",
                      borderRadius: "12px",
                      transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                      border: isSelected
                        ? "1px solid rgba(59, 130, 246, 0.3)"
                        : "1px solid transparent",
                      position: "relative",
                      overflow: "hidden",
                }}
                onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = "rgba(148, 163, 184, 0.08)";
                        e.currentTarget.style.transform = "translateX(4px)";
                      }
                }}
                onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = "transparent";
                        e.currentTarget.style.transform = "translateX(0)";
                      }
                }}
                onClick={() => setSelectedUserId(user.user_id)}
              >
                    {/* Selected indicator */}
                    {isSelected && (
                      <div
                        style={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          bottom: 0,
                          width: "3px",
                          background: "linear-gradient(180deg, #3b82f6 0%, #60a5fa 100%)",
                          borderRadius: "0 4px 4px 0",
                        }}
                      />
                    )}
                    
                <List.Item.Meta
                  avatar={
                    <Badge
                      count={user.unread_count}
                      size="small"
                          offset={[-2, 4]}
                          style={{
                            zIndex: 10,
                          }}
                    >
                      <Avatar
                        src={user.avatar_url}
                        icon={<UserOutlined />}
                            size={48}
                            style={{
                              backgroundColor: isSelected ? "#3b82f6" : "#1e293b",
                              color: "#fff",
                              border: isSelected
                                ? "2px solid rgba(59, 130, 246, 0.5)"
                                : "2px solid rgba(148, 163, 184, 0.2)",
                              boxShadow: isSelected
                                ? "0 4px 12px rgba(59, 130, 246, 0.3)"
                                : "0 2px 8px rgba(0, 0, 0, 0.2)",
                            }}
                      />
                    </Badge>
                  }
                  title={
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            width: "100%",
                            marginBottom: 4,
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 15,
                                color: isSelected ? "#ffffff" : "#e2e8f0",
                                display: "block",
                                marginBottom: 2,
                                fontWeight: isSelected ? 600 : 500,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                          {user.full_name}
                        </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: isSelected ? "#cbd5e1" : "#94a3b8",
                                display: "block",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                          {user.email}
                        </div>
                          </div>
                      {user.last_message && (
                        <div
                          style={{
                            fontSize: 11,
                            color: isSelected ? "#cbd5e1" : "#94a3b8",
                            whiteSpace: "nowrap",
                                marginLeft: 8,
                                flexShrink: 0,
                          }}
                        >
                          {parseVietnamTimestamp(
                            user.last_message.created_at
                          )?.fromNow() || "-"}
                        </div>
                      )}
                        </div>
                  }
                  description={
                        <div style={{ marginTop: 6 }}>
                      {user.last_message && (
                        <div
                          style={{
                                fontSize: 13,
                                color: isSelected ? "#e2e8f0" : "#cbd5e1",
                                lineHeight: 1.4,
                                display: "block",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                          }}
                        >
                          {user.last_message.message}
                        </div>
                      )}
                      {user.unread_count > 0 && (
                            <div style={{ marginTop: 6 }}>
                          <Badge
                            count={user.unread_count}
                                size="small"
                            style={{
                              backgroundColor: "#ef4444",
                                  boxShadow: "0 2px 8px rgba(239, 68, 68, 0.4)",
                                  fontSize: 11,
                                  fontWeight: 600,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  }
                />
              </List.Item>
                );
              }}
          />
          </div>
        ) : (
          <div style={{ padding: "60px 20px", textAlign: "center" }}>
          <Empty
                description={
                  <span style={{ color: "#cbd5e1" }}>Chưa có tin nhắn nào</span>
                }
                image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
            </div>
        )}
      </Sider>

      <Content
        style={{
          display: "flex",
          flexDirection: "column",
          background: "transparent",
          padding: 16,
        }}
      >
        {selectedUserId ? (
          <>
            {/* Chat Header */}
            <div
              style={{
                padding: "16px 20px",
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background:
                  "linear-gradient(135deg, rgba(248, 250, 252, 0.9), rgba(241, 245, 249, 0.9))",
                boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Space size="middle">
                <Avatar
                  src={selectedUser?.avatar_url}
                  icon={<UserOutlined />}
                  size={48}
                />
                <div>
                  <Text
                    strong
                    style={{
                      fontSize: 18,
                      display: "block",
                      marginBottom: 4,
                    }}
                  >
                    {selectedUser?.full_name}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {selectedUser?.email}
                  </Text>
                </div>
              </Space>
            </div>

            {/* Messages Area */}
            <div
              ref={chatContainerRef}
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "16px 8px",
                marginTop: 12,
                marginBottom: 12,
                background: "transparent",
              }}
            >
              {messagesLoading ? (
                <div style={{ textAlign: "center", padding: "20px" }}>
                  <Spin />
                </div>
              ) : messages.length > 0 ? (
                <>
                  {messages.map((msg: ChatMessage) => (
                    <div
                      key={msg.chat_id}
                      style={{
                        marginBottom: "12px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems:
                          msg.sender === "student" ? "flex-start" : "flex-end",
                      }}
                      onMouseEnter={() => setHoveredMessageId(msg.chat_id)}
                      onMouseLeave={() => setHoveredMessageId(null)}
                    >
                      <div
                        style={{
                          ...getMessageStyle(msg.sender),
                          padding: "10px 14px",
                          wordWrap: "break-word",
                          position: "relative",
                        }}
                      >
                        {msg.message}
                      </div>
                      {hoveredMessageId === msg.chat_id && (
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 11,
                            marginTop: 4,
                            marginLeft:
                              msg.sender === "student" ? 8 : "auto",
                            marginRight:
                              msg.sender === "student" ? "auto" : 8,
                            color: "#94a3b8",
                          }}
                        >
                          {formatVietnamTimestampFull(msg.created_at)}
                        </Text>
                      )}
                    </div>
                  ))}
                  {isTyping && (
                    <div
                      style={{
                        marginBottom: "12px",
                        display: "flex",
                        justifyContent: "flex-start",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#f0f0f0",
                          color: "#000",
                          padding: "10px 14px",
                          borderRadius: "12px 12px 12px 4px",
                        }}
                      >
                        Đang nhập...
                      </div>
                    </div>
                  )}
                  {typing && (
                    <div
                      style={{
                        marginBottom: "12px",
                        display: "flex",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#1890ff",
                          color: "#fff",
                          padding: "10px 14px",
                          borderRadius: "12px 12px 4px 12px",
                        }}
                      >
                        Đang gửi...
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </>
              ) : (
                <Empty
                  description="Chưa có tin nhắn nào"
                  style={{ marginTop: "50px" }}
                />
              )}
            </div>

            {/* Input Area */}
            <div
              style={{
                paddingTop: 8,
              }}
            >
              <Space.Compact style={{ width: "100%" }}>
                <TextArea
                  value={message}
                  onChange={(e) => handleMessageChange(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Nhập tin nhắn... (Enter để gửi)"
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  disabled={typing}
                  style={{
                    flex: 1,
                    borderRadius: 12,
                    borderColor: "#e5e7eb",
                  }}
                />
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={handleSendMessage}
                  loading={typing}
                  disabled={!message.trim() || typing}
                >
                  Gửi
                </Button>
              </Space.Compact>
            </div>
          </>
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
            }}
          >
            <Empty description="Chọn một học viên để bắt đầu trò chuyện" />
          </div>
        )}
      </Content>
    </Layout>
  );
};

export default ChatManagementPage;
