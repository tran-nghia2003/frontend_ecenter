import React, { useEffect, useState } from 'react';
import { Card, Typography, Button, Table, Space, message, Modal, Select, Form, Input, InputNumber, Descriptions, Tag, Upload } from 'antd';
import type { UploadFile } from 'antd/es/upload/interface';
import { PlusOutlined } from '@ant-design/icons';
import { usePermissions } from '../../stores/authStore';
import type { Course } from '../../types';
import { coursesApi } from '../../services/api';
import { uploadFileToStorage } from '../../services/upload.service';
import '../../utils/test-cloudinary'; // Load test utility
import { formatVietnamTimestamp, formatVietnamTimestampFull } from '../../utils/timestamp.util';

const PAGE_SIZE = 10;

const { Title } = Typography;

const CoursesPage: React.FC = () => {
  const { canManageCourses, canManageCoursesTeacher } = usePermissions();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Removed external prerequisite modal; manage in create/edit modals
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<number[]>([]);
  const [selectedPrereqIds, setSelectedPrereqIds] = useState<number[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editSelectedTeacherIds, setEditSelectedTeacherIds] = useState<number[]>([]);
  const [editSelectedPrereqIds, setEditSelectedPrereqIds] = useState<number[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [createImageFile, setCreateImageFile] = useState<UploadFile | null>(null);
  const [editImageFile, setEditImageFile] = useState<UploadFile | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [totalCourses, setTotalCourses] = useState(0);

  useEffect(() => {
    fetchCourses();
    // eslint-disable-next-line
  }, []);

  const fetchCourses = async (options: { search?: string; page?: number } = {}) => {
    setLoading(true);
    const searchValue = options.search ?? searchInput;
    const trimmedSearch = searchValue ? searchValue.trim() : '';
    const targetPage = options.page ?? currentPage ?? 1;

    try {
      const data: any = await coursesApi.getAll({
        page: targetPage,
        limit: PAGE_SIZE,
        search: trimmedSearch || undefined,
      });

      const list = data?.data || [];
      setCourses(list);
      if (!trimmedSearch) {
        setAllCourses(list);
      }
      setTotalCourses(data?.total ?? (Array.isArray(list) ? list.length : 0));
      setCurrentPage(targetPage);
    } catch (error) {
      message.error('Không thể tải dữ liệu khoá học!');
    }
    setLoading(false);
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value);

    if (!value) {
      fetchCourses({ search: '', page: 1 });
    }
  };

  const handleSearch = (value: string) => {
    const trimmed = value.trim();
    setSearchInput(trimmed);
    fetchCourses({ search: trimmed, page: 1 });
  };

  const handleRemovePrereq = async (courseId: number, prereqCourseId: number) => {
    try {
      await coursesApi.removePrerequisite(courseId, prereqCourseId);
      message.success('Đã bỏ gán khoá học trước');
      fetchCourses({ page: currentPage });
    } catch (e) {
      // handled by interceptor
    }
  };

  const openEdit = (course: Course) => {
    setEditingCourse(course);
    setEditImageFile(null);
    // prefill edit form
    editForm.setFieldsValue({
      title: (course as any).title,
      description: (course as any).description,
      price: (course as any).price ?? 0,
      level: (course as any).level ?? 'beginner',
      duration_weeks: (course as any).duration_weeks ?? 4,
      language: (course as any).language ?? 'vi',
      status: (course as any).status ?? 'draft',
    });
    // ensure teachers list loaded
    (async () => {
      try {
        const api = (await import('../../services/api')).usersApi;
        const res: any = await api.getTeachers({ page: 1, limit: 1000 });
        setTeachers(res?.data || []);
      } catch {
        // ignore
      }
    })();
    // preselect prerequisites from record if available
    const currentPrereqIds: number[] = ((course as any).course_prerequisites || []).map((pr: any) => pr.prereq_course_id);
    setEditSelectedPrereqIds(currentPrereqIds);
    // we may not have teachers list on record → leave empty; can still add
    setEditSelectedTeacherIds([]);
    setEditOpen(true);
  };

  const handleUpdate = async () => {
    console.log('🔵 [FRONTEND] ==========================================');
    console.log('🔵 [FRONTEND] handleUpdate called - Starting course update');
    
    if (!editingCourse) {
      console.error('❌ [FRONTEND] No editing course found!');
      return;
    }
    
    const courseId = (editingCourse as any).course_id;
    console.log('🔵 [FRONTEND] Updating course ID:', courseId);
    console.log('🔵 [FRONTEND] Current course data:', editingCourse);
    
    try {
      console.log('🔵 [FRONTEND] Validating form fields...');
      const values = await editForm.validateFields();
      console.log('🔵 [FRONTEND] Form validation passed');
      console.log('🔵 [FRONTEND] Form values:', values);
      
      // Upload image directly to Cloudinary if provided
      let imageUrl: string | undefined;
      if (editImageFile) {
        try {
          console.log('📤 [FRONTEND] New image file provided, starting upload...');
          // Get file from originFileObj or directly from editImageFile
          const file = (editImageFile as any).originFileObj || editImageFile;
          if (!(file instanceof File)) {
            throw new Error('Invalid file format');
          }
          console.log('📤 [FRONTEND] File info:', { name: file.name, size: file.size, type: file.type });
          imageUrl = await uploadFileToStorage(file, 'courses');
          console.log('✅ [FRONTEND] Image upload successful, URL:', imageUrl);
          message.success('Đã tải ảnh lên Cloudinary');
        } catch (uploadError: any) {
          console.error('❌ [FRONTEND] Image upload failed:', uploadError);
          console.error('❌ [FRONTEND] Upload error details:', uploadError);
          const errorMsg = uploadError?.message || 'Không thể tải ảnh lên Cloudinary';
          message.error(`Lỗi upload ảnh: ${errorMsg}`);
          return;
        }
      } else {
        console.log('ℹ️ [FRONTEND] No new image file provided, keeping existing image');
      }
      
      // Update course with image_url if new image was uploaded
      const updateData = imageUrl ? { ...values, image_url: imageUrl } : values;
      console.log('📤 [FRONTEND] Calling coursesApi.update with data:', updateData);
      const updated = await coursesApi.update(courseId, updateData);
      console.log('✅ [FRONTEND] Course updated successfully, response:', updated);
      
      // Assign teachers (additive; ignore duplicates)
      if (editSelectedTeacherIds.length) {
        console.log('👨‍🏫 [FRONTEND] Assigning teachers:', editSelectedTeacherIds);
        const teacherResults = await Promise.allSettled(editSelectedTeacherIds.map((tid) => {
          console.log('👨‍🏫 [FRONTEND] Assigning teacher ID:', tid, 'to course ID:', courseId);
          return coursesApi.assignTeacher(courseId, tid);
        }));
        const teacherSuccess = teacherResults.filter(r => r.status === 'fulfilled').length;
        const teacherFailed = teacherResults.filter(r => r.status === 'rejected').length;
        console.log(`✅ [FRONTEND] Teachers assignment: ${teacherSuccess} succeeded, ${teacherFailed} failed`);
      } else {
        console.log('ℹ️ [FRONTEND] No teachers to assign');
      }
      
      // Update prerequisites: add new and remove unselected
      const existingPrereqIds: number[] = ((editingCourse as any).course_prerequisites || []).map((pr: any) => pr.prereq_course_id);
      console.log('📚 [FRONTEND] Existing prerequisites:', existingPrereqIds);
      console.log('📚 [FRONTEND] Selected prerequisites:', editSelectedPrereqIds);
      
      const toAdd = editSelectedPrereqIds.filter((id) => !existingPrereqIds.includes(id));
      const toRemove = existingPrereqIds.filter((id) => !editSelectedPrereqIds.includes(id));
      
      console.log('📚 [FRONTEND] Prerequisites to add:', toAdd);
      console.log('📚 [FRONTEND] Prerequisites to remove:', toRemove);
      
      if (toAdd.length) {
        const addResults = await Promise.allSettled(toAdd.map((pid) => {
          console.log('📚 [FRONTEND] Adding prerequisite ID:', pid, 'to course ID:', courseId);
          return coursesApi.addPrerequisite(courseId, pid);
        }));
        const addSuccess = addResults.filter(r => r.status === 'fulfilled').length;
        const addFailed = addResults.filter(r => r.status === 'rejected').length;
        console.log(`✅ [FRONTEND] Prerequisites added: ${addSuccess} succeeded, ${addFailed} failed`);
      }
      
      if (toRemove.length) {
        const removeResults = await Promise.allSettled(toRemove.map((pid) => {
          console.log('📚 [FRONTEND] Removing prerequisite ID:', pid, 'from course ID:', courseId);
          return coursesApi.removePrerequisite(courseId, pid);
        }));
        const removeSuccess = removeResults.filter(r => r.status === 'fulfilled').length;
        const removeFailed = removeResults.filter(r => r.status === 'rejected').length;
        console.log(`✅ [FRONTEND] Prerequisites removed: ${removeSuccess} succeeded, ${removeFailed} failed`);
      }
      
      console.log('✅ [FRONTEND] Course update completed successfully!');
      message.success('Cập nhật khóa học thành công');
      setEditOpen(false);
      setEditingCourse(null);
      setEditSelectedTeacherIds([]);
      setEditSelectedPrereqIds([]);
      setEditImageFile(null);
      fetchCourses({ page: currentPage });
    } catch (e: any) {
      console.error('❌ [FRONTEND] ==========================================');
      console.error('❌ [FRONTEND] Error updating course:', e);
      console.error('❌ [FRONTEND] Error response:', e?.response);
      console.error('❌ [FRONTEND] Error status:', e?.response?.status);
      console.error('❌ [FRONTEND] Error data:', e?.response?.data);
      console.error('❌ [FRONTEND] Error message:', e?.message);
      const errorMsg = e?.response?.data?.message || e?.message || 'Có lỗi xảy ra khi cập nhật khóa học';
      message.error(errorMsg);
    }
    console.log('🔵 [FRONTEND] ==========================================');
  };

  const openDetails = async (course: Course) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const data: any = await coursesApi.getById((course as any).course_id as any);
      setDetail(data);
    } catch (e) {
      // handled by interceptor
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = () => {
    form.resetFields();
    setSelectedTeacherIds([]);
    setSelectedPrereqIds([]);
    setCreateImageFile(null);
    // preload teachers list and courses list
    (async () => {
      try {
        const api = (await import('../../services/api')).usersApi;
        let res: any = await api.getTeachers({ page: 1, limit: 1000 });
        let list = res?.data || [];
        // Fallback: some environments may not have /users/teachers yet
        if (!Array.isArray(list) || list.length === 0) {
          res = await api.getAll({ page: 1, limit: 1000, role: 'teacher' });
          list = res?.data || [];
        }
        setTeachers(list);
      } catch {
        setTeachers([]);
      }
      // courses already fetched into allCourses
    })();
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    console.log('🟢 [FRONTEND] ==========================================');
    console.log('🟢 [FRONTEND] handleCreate called - Starting course creation');
    try {
      console.log('🟢 [FRONTEND] Validating form fields...');
      const values = await form.validateFields();
      console.log('🟢 [FRONTEND] Form validation passed');
      console.log('🟢 [FRONTEND] Form values:', values);
      setCreating(true);
      
      // Upload image directly to Cloudinary if provided
      let imageUrl: string | undefined;
      if (createImageFile) {
        try {
          console.log('📤 [FRONTEND] Image file provided, starting upload...');
          // Get file from originFileObj or directly from createImageFile
          const file = (createImageFile as any).originFileObj || createImageFile;
          if (!(file instanceof File)) {
            throw new Error('Invalid file format');
          }
          console.log('📤 [FRONTEND] File info:', { name: file.name, size: file.size, type: file.type });
          imageUrl = await uploadFileToStorage(file, 'courses');
          console.log('✅ [FRONTEND] Image upload successful, URL:', imageUrl);
          message.success('Đã tải ảnh lên Cloudinary');
        } catch (uploadError: any) {
          console.error('❌ [FRONTEND] Image upload failed:', uploadError);
          console.error('❌ [FRONTEND] Upload error details:', uploadError);
          const errorMsg = uploadError?.message || 'Không thể tải ảnh lên Cloudinary';
          message.error(`Lỗi upload ảnh: ${errorMsg}`);
          setCreating(false);
          return;
        }
      } else {
        console.log('ℹ️ [FRONTEND] No image file provided');
      }
      
      // Create course with image_url
      const courseData = { ...values, image_url: imageUrl };
      console.log('📤 [FRONTEND] Calling coursesApi.create with data:', courseData);
      const created: any = await coursesApi.create(courseData);
      console.log('✅ [FRONTEND] Course created successfully, response:', created);
      
      const courseId: number = created?.course_id || created?.data?.course_id || created?.course?.course_id || created?.id;
      console.log('🟢 [FRONTEND] Extracted course ID:', courseId);
      
      if (!courseId) {
        console.error('❌ [FRONTEND] Course ID not found in response!');
        throw new Error('Không thể lấy ID khóa học sau khi tạo');
      }
      
      // assign teachers
      if (courseId && selectedTeacherIds.length) {
        console.log('👨‍🏫 [FRONTEND] Assigning teachers:', selectedTeacherIds);
        await Promise.all(selectedTeacherIds.map((tid) => {
          console.log('👨‍🏫 [FRONTEND] Assigning teacher ID:', tid, 'to course ID:', courseId);
          return coursesApi.assignTeacher(courseId, tid);
        }));
        console.log('✅ [FRONTEND] All teachers assigned successfully');
      } else {
        console.log('ℹ️ [FRONTEND] No teachers to assign');
      }
      
      // assign prerequisites
      if (courseId && selectedPrereqIds.length) {
        console.log('📚 [FRONTEND] Adding prerequisites:', selectedPrereqIds);
        await Promise.all(selectedPrereqIds.map((pid) => {
          console.log('📚 [FRONTEND] Adding prerequisite ID:', pid, 'to course ID:', courseId);
          return coursesApi.addPrerequisite(courseId, pid);
        }));
        console.log('✅ [FRONTEND] All prerequisites added successfully');
      } else {
        console.log('ℹ️ [FRONTEND] No prerequisites to add');
      }
      
      console.log('✅ [FRONTEND] Course creation completed successfully!');
      message.success('Tạo khóa học thành công');
      setCreateOpen(false);
      setCreateImageFile(null);
      fetchCourses({ search: searchInput, page: 1 });
    } catch (e: any) {
      console.error('❌ [FRONTEND] ==========================================');
      console.error('❌ [FRONTEND] Error creating course:', e);
      console.error('❌ [FRONTEND] Error response:', e?.response);
      console.error('❌ [FRONTEND] Error status:', e?.response?.status);
      console.error('❌ [FRONTEND] Error data:', e?.response?.data);
      console.error('❌ [FRONTEND] Error message:', e?.message);
      const errorMsg = e?.response?.data?.message || e?.message || 'Có lỗi xảy ra khi tạo khóa học';
      message.error(errorMsg);
    } finally {
      setCreating(false);
      console.log('🟢 [FRONTEND] ==========================================');
    }
  };

  // Debug: Log permissions
  useEffect(() => {
    console.log('🔍 [FRONTEND] Permissions check:', {
      canManageCourses,
      canManageCoursesTeacher,
      hasAccess: canManageCourses || canManageCoursesTeacher
    });
  }, [canManageCourses, canManageCoursesTeacher]);

  if (!canManageCourses && !canManageCoursesTeacher) {
    return <Card><Title level={3}>Không có quyền truy cập!</Title></Card>;
  }

  const columns = [
    { 
      title: 'STT', 
      key: 'stt',
      width: 80,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => {
        return (currentPage - 1) * PAGE_SIZE + index + 1;
      },
    },
    {
      title: 'Ảnh',
      key: 'image',
      render: (_: any, record: any) =>
        record?.image_url ? (
          <img src={record.image_url} alt={record.title} style={{ width: 48, height: 32, objectFit: 'cover', borderRadius: 4 }} />
        ) : (
          '-'
        ),
    },
    { title: 'Tên khoá học', dataIndex: 'title', key: 'title' },
    {
      title: 'Tên giáo viên',
      key: 'teacher_name',
      render: (_: any, record: any) => {
        if (record?.teacher?.full_name) {
          return record.teacher.full_name;
        }
        const courseTeachers = Array.isArray(record?.course_teachers) ? record.course_teachers : [];
        if (courseTeachers.length > 0) {
          const primaryTeacher = courseTeachers[0];
          return primaryTeacher?.users?.full_name || `#${primaryTeacher?.teacher_id || ''}`;
        }
        if (record?.teacher_id) {
          return `#${record.teacher_id}`;
        }
        return '-';
      },
    },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status' },
    {
      title: 'Ngày tạo',
      key: 'created_at',
      render: (_: any, record: any) => formatVietnamTimestamp(record.created_at),
    },
    {
      title: 'Khoá học trước',
      key: 'prerequisites',
      render: (_: any, record: any) => {
        const list: any[] = record?.course_prerequisites || [];
        if (!list.length) return '-';
        return (
          <Space direction="vertical" size={4}>
            {list.map((pr) => (
              <div key={`${record.course_id}-${pr.prereq_course_id}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>{pr?.prereq_courses?.title || `#${pr.prereq_course_id}`}</span>
                {canManageCourses && (
                  <Button type="link" danger size="small" onClick={() => handleRemovePrereq(record.course_id, pr.prereq_course_id)}>
                    Bỏ
                  </Button>
                )}
              </div>
            ))}
          </Space>
        );
      },
    },
    canManageCourses && {
      title: 'Hành động',
      key: 'actions',
      render: (_: any, record: Course) => {
        const courseId = (record as any).course_id;
        console.log('🔵 [FRONTEND] Rendering actions for course:', courseId, 'canManageCourses:', canManageCourses);
        
        // Create delete handler with courseId in closure
        const handleDeleteClickWrapper = (e: React.MouseEvent) => {
          console.log('🟠 [FRONTEND] ==========================================');
          console.log('🟠 [FRONTEND] Delete button clicked!');
          console.log('🟠 [FRONTEND] Course ID:', courseId);
          console.log('🟠 [FRONTEND] Full record:', record);
          console.log('🟠 [FRONTEND] Event:', e);
          console.log('🟠 [FRONTEND] Event type:', e?.type);
          console.log('🟠 [FRONTEND] ==========================================');
          
          // Stop all event propagation
          if (e) {
            e.preventDefault();
            e.stopPropagation();
            if (e.nativeEvent) {
              e.nativeEvent.stopImmediatePropagation();
            }
          }
          
          // Call wrapper function
          console.log('🟠 [FRONTEND] Calling handleDeleteClick with courseId:', courseId);
          handleDeleteClick(record);
        };
        
        return (
          <Space>
            <Button type="link" onClick={() => openDetails(record)}>Xem</Button>
            <Button type="link" onClick={() => openEdit(record)}>Sửa</Button>
            <Button 
              type="link" 
              danger 
              onClick={handleDeleteClickWrapper}
              style={{ color: '#ff4d4f' }}
            >
              Xoá
            </Button>
          </Space>
        );
      },
    },
  ].filter(Boolean);

  // Function to delete course
  const deleteCourse = async (courseId: number) => {
    try {
      console.log('🗑️ [FRONTEND] Starting delete for course ID:', courseId);
      
      // Optimistic update - remove from UI immediately
      setCourses(prev => prev.filter(c => (c as any).course_id !== courseId));
      setAllCourses(prev => prev.filter(c => (c as any).course_id !== courseId));
      
      const result = await coursesApi.delete(courseId);
      console.log('✅ [FRONTEND] Delete successful:', result);
      message.success('Đã xóa khóa học thành công!');
      
      // Refresh from server
      setTimeout(() => {
        fetchCourses({ page: currentPage });
      }, 300);
    } catch (e: any) {
      console.error('❌ [FRONTEND] Delete failed:', e);
      console.error('❌ [FRONTEND] Error response:', e?.response);
      console.error('❌ [FRONTEND] Error status:', e?.response?.status);
      console.error('❌ [FRONTEND] Error data:', e?.response?.data);
      
      // Revert optimistic update on error
      fetchCourses({ page: currentPage });
      
      const errorMsg = e?.response?.data?.message || e?.message || 'Không thể xóa khóa học';
      message.error(errorMsg);
    }
  };

  // Wrapper function for delete button in table
  const handleDeleteClick = (record: Course) => {
    console.log('🟠 [FRONTEND] ==========================================');
    console.log('🟠 [FRONTEND] handleDeleteClick called with record:', record);
    const courseId = (record as any).course_id;
    const courseTitle = (record as any).title || `Course #${courseId}`;
    console.log('🟠 [FRONTEND] Course ID:', courseId);
    console.log('🟠 [FRONTEND] Course Title:', courseTitle);
    
    if (!courseId) {
      console.error('❌ [FRONTEND] Course ID is missing!');
      message.error('Không tìm thấy ID khóa học');
      return;
    }
    
    // Use window.confirm as fallback if Modal.confirm doesn't work
    console.log('🟠 [FRONTEND] Showing confirmation dialog...');
    const confirmed = window.confirm(`Bạn có chắc chắn muốn xóa khóa học "${courseTitle}"? Hành động này không thể hoàn tác.`);
    
    if (confirmed) {
      console.log('🟢 [FRONTEND] ==========================================');
      console.log('🟢 [FRONTEND] User confirmed, calling deleteCourse...');
      console.log('🟢 [FRONTEND] Course ID to delete:', courseId);
      deleteCourse(courseId).catch((error) => {
        console.error('❌ [FRONTEND] Error in deleteCourse:', error);
      });
    } else {
      console.log('🟡 [FRONTEND] User cancelled deletion');
    }
    console.log('🟠 [FRONTEND] ==========================================');
  };


  // Log when component renders
  useEffect(() => {
    console.log('🔍 [FRONTEND] CoursesPage rendered');
    console.log('🔍 [FRONTEND] Courses count:', courses.length);
    console.log('🔍 [FRONTEND] canManageCourses:', canManageCourses);
    console.log('🔍 [FRONTEND] First course ID:', courses[0] ? (courses[0] as any).course_id : 'none');
  }, [courses, canManageCourses]);

  const createUploadFileList: UploadFile[] = createImageFile ? [createImageFile] : [];
  const editUploadFileList: UploadFile[] = editImageFile ? [editImageFile] : [];
  const detailCourseTeachers: any[] = Array.isArray(detail?.course_teachers) ? detail.course_teachers : [];

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={2} style={{ margin: 0 }}>Quản lý khoá học</Title>
        <Space>
          <Input.Search
            allowClear
            placeholder="Tìm theo tên khoá học"
            value={searchInput}
            onChange={handleSearchInputChange}
            onSearch={handleSearch}
            style={{ width: 260 }}
          />
          {canManageCourses && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Thêm khoá học</Button>
          )}
        </Space>
      </Space>
      <Table
        rowKey="course_id"
        loading={loading}
        columns={columns as any}
        dataSource={courses}
        pagination={{ 
          pageSize: PAGE_SIZE,
          current: currentPage,
          total: totalCourses,
          showSizeChanger: false,
          onChange: (page) => {
            fetchCourses({ page });
          },
        }}
      />

      

      <Modal
        title={detail ? `Chi tiết khoá: ${detail.title}` : 'Chi tiết khoá học'}
        open={detailOpen}
        onCancel={() => { setDetailOpen(false); setDetail(null); }}
        footer={null}
        width={800}
      >
        <div style={{ paddingTop: 8 }}>
          {detailLoading ? (
            <div>Đang tải...</div>
          ) : (
          <Descriptions bordered column={1}>
            <Descriptions.Item label="ID">{detail?.course_id ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Tên khoá học">{detail?.title ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Mô tả">{detail?.description ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Ảnh">
              {detail?.image_url ? (
                <img src={detail.image_url} alt={detail?.title} style={{ width: 160, borderRadius: 6 }} />
              ) : (
                '-'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Giá">{typeof detail?.price === 'number' ? detail.price.toLocaleString('vi-VN') + ' ₫' : '-'}</Descriptions.Item>
            <Descriptions.Item label="Trình độ">{detail?.level ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Số tuần">{detail?.duration_weeks ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Ngôn ngữ">{detail?.language ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái">{detail?.status ? <Tag color={detail.status === 'active' ? 'green' : detail.status === 'draft' ? 'blue' : 'default'}>{detail.status}</Tag> : '-'}</Descriptions.Item>
            <Descriptions.Item label="Giáo viên chính">
              {detail?.teacher?.full_name || (detail?.teacher_id ? `#${detail.teacher_id}` : '-')}
            </Descriptions.Item>
            <Descriptions.Item label="Giáo viên phụ trách">
              {detailCourseTeachers.length ? (
                <Space wrap>
                  {detailCourseTeachers.map((ct: any) => (
                    <Tag key={ct.teacher_id}>{ct?.users?.full_name || `#${ct.teacher_id}`}</Tag>
                  ))}
                </Space>
              ) : (
                '-'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày tạo">
              {formatVietnamTimestampFull(detail?.created_at)}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày cập nhật">
              {formatVietnamTimestampFull(detail?.updated_at)}
            </Descriptions.Item>
          </Descriptions>
          )}
        </div>
      </Modal>

      <Modal
        title="Thêm khoá học"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          setCreating(false);
          setCreateImageFile(null);
          setSelectedTeacherIds([]);
          setSelectedPrereqIds([]);
        }}
        onOk={handleCreate}
        okText="Tạo"
        confirmLoading={creating}
        width={720}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ level: 'beginner', status: 'draft' }}
        >
          <Form.Item
            label="Tên khoá học"
            name="title"
            rules={[{ required: true, message: 'Vui lòng nhập tên khoá học' }]}
          >
            <Input placeholder="Nhập tên khoá học" />
          </Form.Item>

          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={4} placeholder="Mô tả ngắn về khoá học" />
          </Form.Item>

          <Form.Item
            label="Giá"
            name="price"
            rules={[{ required: true, message: 'Vui lòng nhập giá khoá học' }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} placeholder="Giá khoá học" />
          </Form.Item>

          <Form.Item
            label="Trình độ"
            name="level"
            rules={[{ required: true, message: 'Vui lòng chọn trình độ' }]}
          >
            <Select
              options={[
                { label: 'Beginner', value: 'beginner' },
                { label: 'Intermediate', value: 'intermediate' },
                { label: 'Advanced', value: 'advanced' },
              ]}
            />
          </Form.Item>

          <Form.Item label="Số tuần" name="duration_weeks">
            <InputNumber min={1} style={{ width: '100%' }} placeholder="Số tuần dự kiến" />
          </Form.Item>

          <Form.Item label="Ngôn ngữ" name="language">
            <Input placeholder="Ngôn ngữ giảng dạy" />
          </Form.Item>

          <Form.Item label="Link Zalo nhóm" name="zalo_link">
            <Input placeholder="https://zalo.me/..." />
          </Form.Item>

          <Form.Item label="Trạng thái" name="status">
            <Select
              options={[
                { label: 'Nháp', value: 'draft' },
                { label: 'Hoạt động', value: 'active' },
                { label: 'Ngưng hoạt động', value: 'inactive' },
              ]}
            />
          </Form.Item>

          <Form.Item label="Giáo viên phụ trách">
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn giáo viên"
              value={selectedTeacherIds}
              onChange={(values) => setSelectedTeacherIds(values as number[])}
              options={(teachers || []).map((t: any) => ({
                value: t.user_id,
                label: t.full_name || t.email || `#${t.user_id}`,
              }))}
            />
          </Form.Item>

          <Form.Item label="Khoá học trước">
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn khoá học"
              value={selectedPrereqIds}
              onChange={(values) => setSelectedPrereqIds(values as number[])}
              options={(allCourses || []).map((c: any) => ({
                value: c.course_id,
                label: c.title,
              }))}
            />
          </Form.Item>

          <Form.Item label="Ảnh khoá học">
            <Upload
              listType="picture"
              maxCount={1}
              beforeUpload={() => false}
              fileList={createUploadFileList}
              onChange={(info) => {
                const fileList = info.fileList.slice(-1);
                setCreateImageFile(fileList[0] || null);
              }}
              onRemove={() => {
                setCreateImageFile(null);
              }}
            >
              <Button>Chọn ảnh</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingCourse ? `Chỉnh sửa: ${(editingCourse as any).title}` : 'Chỉnh sửa khoá học'}
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingCourse(null);
          setEditSelectedTeacherIds([]);
          setEditSelectedPrereqIds([]);
          setEditImageFile(null);
        }}
        onOk={handleUpdate}
        okText="Lưu"
        width={720}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item
            label="Tên khoá học"
            name="title"
            rules={[{ required: true, message: 'Vui lòng nhập tên khoá học' }]}
          >
            <Input placeholder="Nhập tên khoá học" />
          </Form.Item>

          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={4} placeholder="Mô tả ngắn về khoá học" />
          </Form.Item>

          <Form.Item
            label="Giá"
            name="price"
            rules={[{ required: true, message: 'Vui lòng nhập giá khoá học' }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} placeholder="Giá khoá học" />
          </Form.Item>

          <Form.Item label="Trình độ" name="level">
            <Select
              options={[
                { label: 'Beginner', value: 'beginner' },
                { label: 'Intermediate', value: 'intermediate' },
                { label: 'Advanced', value: 'advanced' },
              ]}
            />
          </Form.Item>

          <Form.Item label="Số tuần" name="duration_weeks">
            <InputNumber min={1} style={{ width: '100%' }} placeholder="Số tuần dự kiến" />
          </Form.Item>

          <Form.Item label="Ngôn ngữ" name="language">
            <Input placeholder="Ngôn ngữ giảng dạy" />
          </Form.Item>

          <Form.Item label="Trạng thái" name="status">
            <Select
              options={[
                { label: 'Nháp', value: 'draft' },
                { label: 'Hoạt động', value: 'active' },
                { label: 'Ngưng hoạt động', value: 'inactive' },
              ]}
            />
          </Form.Item>

          <Form.Item label="Giáo viên phụ trách">
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn giáo viên"
              value={editSelectedTeacherIds}
              onChange={(values) => setEditSelectedTeacherIds(values as number[])}
              options={(teachers || []).map((t: any) => ({
                value: t.user_id,
                label: t.full_name || t.email || `#${t.user_id}`,
              }))}
            />
          </Form.Item>

          <Form.Item label="Khoá học trước">
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn khoá học"
              value={editSelectedPrereqIds}
              onChange={(values) => setEditSelectedPrereqIds(values as number[])}
              options={(allCourses || [])
                .filter((c: any) => !editingCourse || c.course_id !== (editingCourse as any).course_id)
                .map((c: any) => ({
                  value: c.course_id,
                  label: c.title,
                }))}
            />
          </Form.Item>

          <Form.Item label="Ảnh hiện tại">
            {editingCourse?.image_url ? (
              <img
                src={(editingCourse as any).image_url}
                alt={(editingCourse as any).title}
                style={{ width: 160, borderRadius: 6 }}
              />
            ) : (
              '-'
            )}
          </Form.Item>

          <Form.Item label="Ảnh mới">
            <Upload
              listType="picture"
              maxCount={1}
              beforeUpload={() => false}
              fileList={editUploadFileList}
              onChange={(info) => {
                const fileList = info.fileList.slice(-1);
                setEditImageFile(fileList[0] || null);
              }}
              onRemove={() => {
                setEditImageFile(null);
              }}
            >
              <Button>Chọn ảnh</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default CoursesPage;
