import React from "react";
import { Layout, Menu, Avatar, Dropdown, Button, Tooltip } from "antd";
import { useNavigate, useLocation } from "react-router-dom";
import {
  DashboardOutlined,
  UserOutlined,
  BookOutlined,
  TeamOutlined,
  BarChartOutlined,
  DollarOutlined,
  BellOutlined,
  SettingOutlined,
  TrophyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SolutionOutlined,
  SafetyOutlined,
  CheckSquareOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import { BookOutlined as GraduationCapOutlined } from "@ant-design/icons";
import { useAuth, usePermissions } from "../../stores/authStore";

const { Sider } = Layout;

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isAdmin } = useAuth();
  const permissions = usePermissions();
  const [collapsed, setCollapsed] = React.useState(false);

  // Menu items: luôn hiển thị các chức năng; những mục không có quyền sẽ bị disable
  const getMenuItems = () => {
    const createMenuItem = (
      key: string,
      label: React.ReactNode,
      icon: React.ReactNode,
      disabled = false
    ) => ({
      key,
      icon,
      label,
      disabled,
      style: {
        borderRadius: 10,
        marginInline: 12,
        marginBlock: 4,
        fontWeight: 500,
      },
    });

    const sections = [
      {
        key: "academic",
        label: "Học thuật",
        items: [
          createMenuItem(
            "/courses",
            "Quản lý khóa học",
            <BookOutlined />,
            !(
              permissions.canManageCourses ||
              permissions.canManageCoursesTeacher
            )
          ),
          createMenuItem(
            "/lessons",
            "Quản lý bài học",
            <BookOutlined />,
            !(isAdmin || permissions.canManageLessons || permissions.canManageLessonsTeacher)
          ),
          createMenuItem(
            "/classes",
            "Quản lý lớp học",
            <TeamOutlined />,
            !(
              isAdmin ||
              permissions.canManageClasses ||
              permissions.canManageClassesTeacher
            )
          ),
          createMenuItem(
            "/attendance",
            "Điểm danh / chấm điểm",
            <CheckSquareOutlined />,
            !(
              isAdmin ||
              permissions.canManageAttendance ||
              permissions.canManageAttendanceTeacher ||
              permissions.canManageClasses ||
              permissions.canManageClassesTeacher
            )
          ),
          createMenuItem(
            "/progress",
            "Tiến độ học tập",
            <BarChartOutlined />,
            !(
              permissions.canViewProgress ||
              permissions.canViewProgressSalesStaff ||
              permissions.canViewProgressTeacher
            )
          ),
          createMenuItem(
            "/teaching-schedule",
            "Lịch giảng dạy",
            <CalendarOutlined />,
            false // Tất cả user đều có thể xem, nhưng chỉ hiển thị khi có lịch
          ),
        ],
      },
      {
        key: "sales",
        label: "Kinh doanh",
        items: [
          createMenuItem(
            "/payments",
            "Thanh toán",
            <DollarOutlined />,
            !(
              isAdmin ||
              permissions.canViewPayments ||
              permissions.canManagePayments ||
              permissions.canManagePaymentsSalesStaff
            )
          ),
          createMenuItem(
            "/registrations",
            "Ghi danh",
            <TeamOutlined />,
            !(isAdmin || permissions.canManageRegistrations)
          ),
        ],
      },
      {
        key: "system",
        label: "Hệ thống",
        items: [
          createMenuItem(
            "/users",
            "Quản lý người dùng",
            <UserOutlined />,
            !(isAdmin || permissions.canManageUsers)
          ),
          createMenuItem(
            "/system",
            "Cài đặt hệ thống",
            <SettingOutlined />,
            !(isAdmin || permissions.canConfigureSystem)
          ),
          createMenuItem(
            "/roles-management",
            "Quản lý vai trò",
            <SolutionOutlined />,
            !(isAdmin || permissions.canManageRoles)
          ),
          createMenuItem(
            "/permissions-management",
            "Quản lý quyền",
            <SafetyOutlined />,
            !(isAdmin || permissions.canManagePermissions)
          ),
          createMenuItem(
            "/notifications-management",
            "Quản lý thông báo",
            <BellOutlined />,
            !(
              isAdmin ||
              permissions.canManageNotifications ||
              permissions.canManageNotificationsTeacher
            )
          ),
          createMenuItem(
            "/certificates",
            "Chứng chỉ",
            <TrophyOutlined />,
            !(
              isAdmin ||
              permissions.canManageCertificates ||
              permissions.canViewCertificates
            )
          ),
          createMenuItem(
            "/reviews-management",
            "Quản lý đánh giá",
            <BarChartOutlined />,
            !(isAdmin || permissions.canManageReviews)
          ),
          createMenuItem(
            "/chat-management",
            "Quản lý Chat",
            <BellOutlined />,
            !(isAdmin || permissions.canManageChat)
          ),
          createMenuItem(
            "/minigames",
            "MiniGames",
            <BarChartOutlined />,
            !(isAdmin || permissions.canManageMinigames)
          ),
          createMenuItem(
            "/posts-management",
            "Quản lý bài viết",
            <BarChartOutlined />,
            !(isAdmin || permissions.canManagePosts)
          ),
          createMenuItem(
            "/activity",
            "Nhật ký",
            <BarChartOutlined />,
            !(isAdmin || permissions.canManageActivityLogs)
          ),
          createMenuItem(
            "/utilities",
            "Tiện ích",
            <SettingOutlined />,
            !isAdmin
          ),
        ],
      },
    ];

    const menuItems = [
      createMenuItem("/dashboard", "Tổng quan", <DashboardOutlined />),
      ...sections.map((section) => ({
        key: `section-${section.key}`,
        type: "group" as const,
        label: collapsed ? (
          ""
        ) : (
          <span className="text-[11px] uppercase tracking-[0.2em] text-slate-300 px-3">
            {section.label}
          </span>
        ),
        children: section.items,
      })),
    ];

    return menuItems;
  };

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const userMenuItems = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Thông tin cá nhân",
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Đăng xuất",
      onClick: handleLogout,
    },
  ];

  return (
    <Sider
      trigger={null}
      collapsible
      collapsed={collapsed}
      collapsedWidth={72}
      className="shadow-xl"
      width={260}
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        bottom: 0,
        height: "100vh",
        zIndex: 100,
        overflow: "auto",
        background: "linear-gradient(180deg, #0f172a 0%, #1e293b 100%)",
      }}
    >
      <div className="flex flex-col h-full text-white">
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <GraduationCapOutlined className="text-2xl text-sky-400" />
            {!collapsed && (
              <span className="text-lg font-semibold tracking-wide">
                LMS Dashboard
              </span>
            )}
          </div>
          <Tooltip title={collapsed ? "Mở rộng" : "Thu gọn"}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="text-white/70 hover:!text-white"
            />
          </Tooltip>
        </div>

        {/* Menu */}
        <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
          <Menu
            mode="inline"
            theme="dark"
            selectedKeys={[location.pathname]}
            items={getMenuItems()}
            onClick={handleMenuClick}
            className="border-none bg-transparent font-medium text-[15px]"
            inlineIndent={24}
          />
        </div>

        {/* User Info */}
        <div className="px-4 pb-5">
          <Dropdown
            menu={{ items: userMenuItems }}
            placement="topRight"
            trigger={["click"]}
          >
            <div className="cursor-pointer rounded-xl border border-white/10 bg-white/10 p-3 hover:bg-white/20 transition flex items-center gap-3">
              <Avatar
                icon={<UserOutlined />}
                size={collapsed ? 36 : 44}
                className="bg-sky-500"
              />
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {user?.full_name}
                  </div>
                  <div className="text-xs text-white/70 truncate">
                    {user?.email}
                  </div>
                </div>
              )}
            </div>
          </Dropdown>
        </div>
      </div>
    </Sider>
  );
};

export default Sidebar;
