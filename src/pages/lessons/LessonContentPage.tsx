import React from "react";
import {
  Card,
  Tabs,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Popconfirm,
  message,
  Radio,
  Alert,
  Drawer,
  Tag,
  Typography,
  Divider,
} from "antd";
import {
  SoundOutlined,
  EditOutlined,
  CopyOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { lessonsApi } from "../../services/api";
import { formatVietnamTimestamp } from "../../utils/timestamp.util";

// Antd v5: use Tabs items instead of deprecated TabPane

const QUESTION_TYPE_OPTIONS = [
  { value: "multiple_choice", label: "Trắc nghiệm" },
  { value: "true_false", label: "Đúng/Sai" },
  { value: "fill_blank", label: "Điền vào chỗ trống" },
];

const LETTER_OPTIONS = [
  { value: "A", label: "A" },
  { value: "B", label: "B" },
  { value: "C", label: "C" },
  { value: "D", label: "D" },
];

const normalizeOptions = (options: any): string[] => {
  if (!Array.isArray(options)) {
    return [];
  }
  return options
    .map((item) => (typeof item === "string" ? item : item?.text || ""))
    .filter(Boolean);
};

const formatCorrectAnswers = (question: any): string => {
  if (!question) return "";
  const answers = Array.isArray(question.correct_answer)
    ? question.correct_answer
    : question.correct_answer
    ? [question.correct_answer]
    : [];
  return answers.join(", ");
};

const formatLessonTimestamp = (value?: string | null) =>
  formatVietnamTimestamp(value);

const MediaTab: React.FC<{ lessonId: number }> = ({ lessonId }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [form] = Form.useForm();
  const modalFileInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [fileUploaded, setFileUploaded] = React.useState<boolean>(false);
  const [uploadMethod, setUploadMethod] = React.useState<"url" | "upload">(
    "url"
  );
  const [viewModalOpen, setViewModalOpen] = React.useState(false);
  const [viewUrl, setViewUrl] = React.useState<string>("");
  const [viewType, setViewType] = React.useState<"pdf" | "image" | "video">(
    "pdf"
  );
  const [fileError, setFileError] = React.useState<string>("");

  // Helper function để format PDF URL cho hiển thị
  const formatPdfUrl = (url: string): string => {
    if (!url) return url;
    // Nếu là Cloudinary URL và chưa có #toolbar, thêm vào
    if (url.includes("cloudinary.com") && !url.includes("#")) {
      return `${url}#toolbar=0`;
    }
    // Nếu đã có query params, thêm #toolbar vào cuối
    if (url.includes("?")) {
      return `${url}#toolbar=0`;
    }
    // Nếu chưa có gì, thêm #toolbar
    return `${url}#toolbar=0`;
  };

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-media", lessonId],
    queryFn: () => lessonsApi.getMedia(lessonId),
  });

  const uploadFileMutation = useMutation({
    mutationFn: async (file: File) => {
      console.log("📤 [uploadFileMutation] Starting upload to Cloudinary...");
      console.log(
        "   └─ File:",
        file.name,
        file.type,
        `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
      );
      
      const mime = file.type;
      let mediaType: "video" | "image" | "pdf" = "image";
      if (mime.startsWith("video/")) mediaType = "video";
      else if (mime === "application/pdf") mediaType = "pdf";

      try {
        const { apiClient } = await import("../../services/api");
        
        // Tính timeout động cho file lớn (đặc biệt là PDF nhiều trang)
        const fileSizeMB = file.size / (1024 * 1024);
        let customTimeout: number | undefined;
        
        // Với PDF, tăng timeout đáng kể vì có thể mất thời gian xử lý
        if (mediaType === "pdf") {
          // Ước tính: 1MB = 10 giây, tối thiểu 2 phút, tối đa 10 phút
          customTimeout = Math.max(
            120000,
            Math.min(600000, fileSizeMB * 10000)
          );
          console.log(
            `   └─ PDF file detected, using extended timeout: ${(
              customTimeout / 1000
            ).toFixed(0)}s`
          );
        }

        const uploadResponse = await apiClient.uploadFile<{ 
          media_url: string; 
          media_type: string;
          duration_seconds?: number;
          total_pages?: number;
        }>(
          `/lessons/${lessonId}/upload-only`,
          file,
          { type: mediaType },
          customTimeout
        );
        
        console.log(
          "☁️ [uploadFileMutation] Cloudinary upload response:",
          JSON.stringify(uploadResponse, null, 2)
        );
        
        // Extract URL và metadata từ response
        const uploadedUrl =
          (uploadResponse as any)?.media_url ||
          (uploadResponse as any)?.data?.media_url ||
          (uploadResponse as any)?.url;
        const detectedType =
          (uploadResponse as any)?.media_type ||
          (uploadResponse as any)?.data?.media_type ||
          mediaType;
        const durationSeconds =
          (uploadResponse as any)?.duration_seconds ||
          (uploadResponse as any)?.data?.duration_seconds;
        const totalPages =
          (uploadResponse as any)?.total_pages ||
          (uploadResponse as any)?.data?.total_pages;
        
        if (!uploadedUrl) {
          console.error(
            "❌ [uploadFileMutation] Cannot extract URL from response:",
            uploadResponse
          );
          throw new Error(
            "Không thể lấy URL sau khi upload. Vui lòng thử lại."
          );
        }
        
        console.log("✅ [uploadFileMutation] Upload successful!");
        console.log("   └─ URL:", uploadedUrl);
        console.log("   └─ Type:", detectedType);
        if (durationSeconds)
          console.log("   └─ Duration:", durationSeconds, "seconds");
        if (totalPages) console.log("   └─ Pages:", totalPages);
        
        return {
          url: uploadedUrl,
          media_type: detectedType,
          duration_seconds: durationSeconds,
          total_pages: totalPages,
        };
      } catch (error: any) {
        console.error("❌ [uploadFileMutation] Upload error:", error);
        console.error("   └─ Error message:", error?.message);
        console.error("   └─ Error code:", error?.code);
        console.error("   └─ Error response:", error?.response?.data);
        
        // Hiển thị thông báo lỗi chi tiết hơn
        let errorMessage = "Tải lên Cloudinary thất bại";
        if (
          error?.code === "ECONNABORTED" ||
          error?.message?.includes("timeout")
        ) {
          errorMessage =
            "Upload quá lâu, file có thể quá lớn. Vui lòng thử lại hoặc chọn file nhỏ hơn.";
        } else if (error?.response?.data?.message) {
          errorMessage = error.response.data.message;
        } else if (error?.message) {
          errorMessage = error.message;
        }
        
        throw new Error(errorMessage);
      }
    },
    onSuccess: (data) => {
      console.log("✅ [uploadFileMutation] Upload successful:", data);
      // Tự động điền URL và metadata vào form
      form.setFieldsValue({ 
        media_url: data.url,
        media_type: data.media_type,
        duration_seconds: data.duration_seconds,
        total_pages: data.total_pages,
      });
      setFileUploaded(true);
      message.success("Đã tải lên Cloudinary thành công");
    },
    onError: (error: any) => {
      console.error("❌ [uploadFileMutation] Upload error (onError):", error);
      const errorMessage = error?.message || "Tải lên Cloudinary thất bại";
      message.error(errorMessage);
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      console.log(
        "💾 [createMutation] Saving to database with payload:",
        JSON.stringify(payload, null, 2)
      );
      
      // Đảm bảo có media_url và media_type trước khi lưu
      if (!payload.media_url || !payload.media_type) {
        throw new Error("Thiếu thông tin media_url hoặc media_type");
      }
      
      const result = await lessonsApi.createMedia(lessonId, payload);
      console.log("✅ [createMutation] Database save result:", result);
      return result;
    },
    onSuccess: (data) => {
      console.log("✅ Create media success:", data);
      message.success("✅ Đã lưu vào database thành công!");
      queryClient.invalidateQueries({ queryKey: ["lesson-media", lessonId] });
      setIsModalOpen(false);
      form.resetFields();
      setSelectedFile(null);
      setFileUploaded(false);
      setUploadMethod("url");
      if (modalFileInputRef.current) {
        modalFileInputRef.current.value = "";
      }
    },
    onError: (error: any) => {
      console.error("❌ Create media error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Có lỗi xảy ra khi thêm nội dung";
      message.error(`❌ Lỗi: ${errorMessage}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (mediaId: number) => lessonsApi.deleteMedia(mediaId),
    onSuccess: () => {
      message.success("Xóa nội dung thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-media", lessonId] });
    },
  });

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      console.log("⚠️ [handleFileSelect] No file selected");
      return;
    }

    console.log(
      "📁 [handleFileSelect] File selected:",
      file.name,
      `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
    );

    // Kiểm tra kích thước file trước khi chọn (Cloudinary free plan giới hạn 10MB)
    const fileSizeMB = file.size / (1024 * 1024);
    const maxSizeMB = 10;
    
    console.log(
      `🔍 [handleFileSelect] File size check: ${fileSizeMB.toFixed(
        2
      )} MB vs ${maxSizeMB} MB limit`
    );
    
    if (fileSizeMB > maxSizeMB) {
      const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
        2
      )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
      console.error("❌ [handleFileSelect] File too large:", errorMsg);
      setFileError(errorMsg);
      message.error(errorMsg, 5); // Hiển thị 5 giây
      // Reset input
      if (modalFileInputRef.current) {
        modalFileInputRef.current.value = "";
      }
      return;
    }
    
    console.log("✅ [handleFileSelect] File size OK, proceeding...");
    setFileError(""); // Clear error nếu file hợp lệ

    setSelectedFile(file);
    setFileUploaded(false);
    // Reset URL khi chọn file mới
    form.setFieldsValue({ media_url: "" });
    
    // Tự động điền loại dựa trên file type
    const mime = file.type;
    let mediaType: "video" | "image" | "pdf" = "image";
    if (mime.startsWith("video/")) mediaType = "video";
    else if (mime === "application/pdf") mediaType = "pdf";

    form.setFieldsValue({ media_type: mediaType });
    
    // Hiển thị thông báo thành công
    message.success(
      `Đã chọn file: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`,
      3
    );

    // Extract metadata ngay khi chọn file (không block, chạy async)
    console.log(
      "🔍 [handleFileSelect] Extracting metadata for:",
      file.name,
      file.type,
      `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
    );
    
    // Reset input để có thể chọn lại file cùng tên
    if (modalFileInputRef.current) {
      modalFileInputRef.current.value = "";
    }
    
    // Extract metadata không block - chạy async
    if (mediaType === "video") {
      // Extract duration từ video file bằng HTML5 video element
      try {
        const videoUrl = URL.createObjectURL(file);
        const video = document.createElement("video");
        video.preload = "metadata";
        
        video.onloadedmetadata = () => {
          URL.revokeObjectURL(videoUrl);
          const duration = Math.round(video.duration);
          console.log(
            "✅ [handleFileSelect] Video duration extracted:",
            duration,
            "seconds"
          );
          form.setFieldsValue({ duration_seconds: duration });
          message.success(`Đã tự động điền thời lượng: ${duration} giây`);
        };
        
        video.onerror = () => {
          URL.revokeObjectURL(videoUrl);
          console.warn(
            "⚠️ [handleFileSelect] Could not extract video duration"
          );
        };
        
        video.src = videoUrl;
      } catch (error) {
        console.error(
          "❌ [handleFileSelect] Error extracting video duration:",
          error
        );
      }
    } else if (mediaType === "pdf") {
      // Extract số trang từ PDF bằng cách gọi backend (async, không block)
      // Chạy trong background, không ảnh hưởng đến việc upload
      (async () => {
        try {
          console.log("📄 [handleFileSelect] Extracting PDF pages (async)...");
          console.log(
            "   └─ File:",
            file.name,
            `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
          );
          
          const { apiClient } = await import("../../services/api");
          
          // Tăng timeout cho file PDF lớn
          const fileSizeMB = file.size / (1024 * 1024);
          const timeout = Math.max(60000, Math.min(300000, fileSizeMB * 10000)); // 60s - 5min, ước tính 10s/MB
          
          const response = await apiClient.uploadFile<{ total_pages: number }>(
            `/lessons/${lessonId}/extract-pdf-metadata`,
            file,
            {},
            timeout
          );
          
          console.log(
            "📄 [handleFileSelect] Response received:",
            JSON.stringify(response, null, 2)
          );
          
          // Thử nhiều cách để lấy total_pages
          const totalPages =
            (response as any)?.total_pages ||
            (response as any)?.data?.total_pages ||
            (typeof response === "number" ? response : null);
          
          console.log(
            "📄 [handleFileSelect] Extracted total_pages:",
            totalPages
          );
          
          if (totalPages && typeof totalPages === "number" && totalPages > 0) {
            console.log(
              "✅ [handleFileSelect] PDF pages extracted:",
              totalPages
            );
            form.setFieldsValue({ total_pages: totalPages });
            message.success(`Đã tự động điền số trang: ${totalPages} trang`);
          } else {
            console.warn(
              "⚠️ [handleFileSelect] Could not extract valid total_pages from response"
            );
            console.warn("   └─ Response:", response);
          }
        } catch (error: any) {
          console.error(
            "❌ [handleFileSelect] Error extracting PDF pages (non-blocking):"
          );
          console.error("   └─ Error:", error);
          console.error("   └─ Error message:", error?.message);
          console.error("   └─ Error response:", error?.response?.data);
          // Không hiển thị lỗi cho user vì đây là tính năng tự động, không ảnh hưởng đến upload
          console.log("   ℹ️  User vẫn có thể upload file bình thường");
        }
      })();
    }
  };

  const handleUpload = () => {
    if (!selectedFile) {
      console.warn("⚠️ [handleUpload] No file selected");
      message.warning("Chưa có file để upload", 3);
      return;
    }
    
    console.log("📤 [handleUpload] Starting upload for:", selectedFile.name);
    
    // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
    const fileSizeMB = selectedFile.size / (1024 * 1024);
    const maxSizeMB = 10;
    
    console.log(
      `🔍 [handleUpload] File size check: ${fileSizeMB.toFixed(
        2
      )} MB vs ${maxSizeMB} MB limit`
    );
    
    if (fileSizeMB > maxSizeMB) {
      const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
        2
      )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
      console.error("❌ [handleUpload] File too large:", errorMsg);
      message.error(errorMsg, 5); // Hiển thị 5 giây
      return;
    }
    
    console.log("✅ [handleUpload] File size OK, starting upload...");
    uploadFileMutation.mutate(selectedFile);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFileUploaded(false);
    form.setFieldsValue({ 
      media_url: "",
      media_type: undefined,
      duration_seconds: undefined,
      total_pages: undefined,
    });
    if (modalFileInputRef.current) {
      modalFileInputRef.current.value = "";
    }
  };

  const handleSubmit = (values: any) => {
    console.log("🔵 [handleSubmit] Called with:", {
      uploadMethod, 
      selectedFile: selectedFile?.name, 
      fileUploaded, 
      media_url: values.media_url,
      media_type: values.media_type,
      values,
    });
    
    // Kiểm tra nếu chọn upload method thì phải có file đã upload
    if (uploadMethod === "upload") {
      if (!selectedFile) {
        console.warn("⚠️ [handleSubmit] No file selected");
        message.error("Vui lòng chọn tệp để tải lên");
        return;
      }
      if (!fileUploaded) {
        console.warn("⚠️ [handleSubmit] File not uploaded yet");
        message.warning("Vui lòng upload file lên Cloudinary trước khi lưu");
        return;
      }
      if (!values.media_url) {
        console.warn("⚠️ [handleSubmit] No media_url in form values");
        message.error("Chưa có URL từ Cloudinary. Vui lòng upload lại file.");
        return;
      }
    }

    // Kiểm tra nếu chọn URL method thì phải có URL
    if (uploadMethod === "url" && !values.media_url) {
      console.warn("⚠️ [handleSubmit] No media_url for URL method");
      message.error("Vui lòng nhập đường dẫn Cloudinary");
      return;
    }

    // Kiểm tra media_type
    if (!values.media_type) {
      console.warn("⚠️ [handleSubmit] No media_type");
      message.error("Vui lòng chọn loại nội dung");
      return;
    }

    const payload = {
      ...values,
      duration_seconds:
        values.duration_seconds === undefined ||
        values.duration_seconds === null ||
        values.duration_seconds === ""
          ? undefined
          : Number(values.duration_seconds),
      total_pages:
        values.total_pages === undefined ||
        values.total_pages === null ||
        values.total_pages === ""
          ? undefined
          : Number(values.total_pages),
    };
    
    console.log(
      "✅ [handleSubmit] All checks passed, calling createMutation.mutate"
    );
    console.log("   └─ Payload:", JSON.stringify(payload, null, 2));
    createMutation.mutate(payload);
  };

  return (
    <Card
      title="Tư liệu / Nội dung đa phương tiện"
      extra={
        <Button type="primary" onClick={() => setIsModalOpen(true)}>
          Thêm mới
        </Button>
      }
    >
      <Table
        loading={isLoading}
        rowKey={(r: any) => r.media_id}
        dataSource={(data as any) || []}
        columns={[
          { title: "ID", dataIndex: "media_id" },
          { title: "Loại", dataIndex: "media_type" },
          { title: "Đường dẫn", dataIndex: "media_url" },
          {
            title: "Thời lượng (giây)",
            dataIndex: "duration_seconds",
            render: (value: number | null | undefined) => value ?? "-",
          },
          {
            title: "Số trang",
            dataIndex: "total_pages",
            render: (value: number | null | undefined) => value ?? "-",
          },
          {
            title: "Hành động",
            render: (record: any) => (
              <Space>
                <Button
                  type="link"
                  onClick={() => {
                    // Đóng modal trước nếu đang mở, sau đó mở lại với URL mới
                    if (viewModalOpen) {
                      setViewModalOpen(false);
                      // Đợi một chút để modal đóng hoàn toàn
                      setTimeout(() => {
                        setViewUrl(record.media_url);
                        setViewType(record.media_type || "pdf");
                        setViewModalOpen(true);
                      }, 100);
                    } else {
                      setViewUrl(record.media_url);
                      setViewType(record.media_type || "pdf");
                      setViewModalOpen(true);
                    }
                  }}
                >
                  Xem
                </Button>
                <Popconfirm
                  title="Xóa nội dung này?"
                  onConfirm={() => deleteMutation.mutate(record.media_id)}
                >
                  <Button type="link" danger>
                    Xóa
                  </Button>
                </Popconfirm>
              </Space>
            ),
            width: 160,
          },
        ]}
        pagination={false}
      />

      <Modal
        title="Thêm nội dung"
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          form.resetFields();
          setUploadMethod("url");
          setSelectedFile(null);
          setFileUploaded(false);
          setFileError("");
          // Đảm bảo reset file input
          if (modalFileInputRef.current) {
            modalFileInputRef.current.value = "";
          }
          console.log("🚪 [Modal Close] Reset all fields");
        }}
        onOk={() => form.submit()}
        okText="Thêm"
        okButtonProps={{ loading: createMutation.isPending }}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item label="Phương thức thêm nội dung">
            <Radio.Group
              value={uploadMethod}
              onChange={(e) => {
                setUploadMethod(e.target.value);
                // Reset tất cả các field khi đổi phương thức
                form.setFieldsValue({ 
                  media_url: "",
                  media_type: undefined,
                  duration_seconds: undefined,
                  total_pages: undefined,
                });
                setSelectedFile(null);
                setFileUploaded(false);
                setFileError("");
                if (modalFileInputRef.current) {
                  modalFileInputRef.current.value = "";
                }
                console.log("🔄 [Method Change] Cleared all fields");
              }}
            >
              <Radio value="url">Nhập link từ Cloudinary</Radio>
              <Radio value="upload">Tải tệp từ máy lên Cloudinary</Radio>
            </Radio.Group>
          </Form.Item>

          {uploadMethod === "url" ? (
            <>
              <Form.Item
                name="media_type"
                label="Loại"
                rules={[{ required: true, message: "Chọn loại nội dung" }]}
              >
                <Select
                  placeholder="Chọn loại nội dung"
                  options={[
                    { value: "video", label: "Video" },
                    { value: "image", label: "Hình ảnh" },
                    { value: "pdf", label: "PDF" },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="media_url"
                label="Đường dẫn Cloudinary"
                rules={[
                  { required: true, message: "Nhập đường dẫn từ Cloudinary" },
                ]}
              > 
                <Input placeholder="https://res.cloudinary.com/..." />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item label="Chọn tệp từ máy">
                <Button
                  onClick={() => modalFileInputRef.current?.click()}
                  block
                >
                  Chọn tệp
                </Button>
                <input
                  type="file"
                  ref={modalFileInputRef}
                  hidden
                  onChange={handleFileSelect}
                  accept="image/*,video/*,application/pdf"
                />
                {fileError && (
                  <Alert
                    message="Lỗi"
                    description={fileError}
                    type="error"
                    showIcon
                    closable
                    onClose={() => setFileError("")}
                    style={{ marginTop: 8 }}
                  />
                )}
                {selectedFile && !fileError && (
                  <div style={{ marginTop: 8 }}>
                    <Space direction="vertical" style={{ width: "100%" }}>
                      <Space>
                        <span style={{ fontSize: 12, color: "#666" }}>
                          {selectedFile.name} {fileUploaded && "(Đã upload)"}
                        </span>
                        <Button
                          type="primary"
                          onClick={handleUpload}
                          loading={uploadFileMutation.isPending}
                          disabled={fileUploaded}
                        >
                          Upload
                        </Button>
                        <Button danger size="small" onClick={handleRemoveFile}>
                          Xóa file
                        </Button>
                      </Space>
                      {fileUploaded && form.getFieldValue("media_url") && (
                        <div style={{ marginTop: 8 }}>
                          <div
                            style={{
                              fontSize: 12,
                              color: "#666",
                              marginBottom: 4,
                            }}
                          >
                            <strong>Đường dẫn đã upload:</strong>
                          </div>
                          <Input.TextArea
                            value={form.getFieldValue("media_url")}
                            readOnly
                            rows={2}
                            style={{ 
                              fontSize: 11, 
                              fontFamily: "monospace",
                              backgroundColor: "#f5f5f5",
                              cursor: "text",
                            }}
                            onClick={(e) => {
                              (e.target as HTMLTextAreaElement).select();
                            }}
                          />
                        </div>
                      )}
                    </Space>
                  </div>
                )}
                <div style={{ marginTop: 8, color: "#666", fontSize: "12px" }}>
                  Sau khi chọn tệp, bấm "Upload" để tải lên Cloudinary, sau đó
                  bấm "Thêm" để lưu vào database.
                </div>
              </Form.Item>
              <Form.Item 
                name="media_type" 
                label="* Loại" 
                rules={[{ required: true, message: "Chọn loại nội dung" }]}
                tooltip="Sẽ tự động điền sau khi chọn tệp"
              > 
                <Select
                  placeholder="Sẽ tự động điền sau khi chọn tệp"
                  options={[
                    { value: "video", label: "Video" },
                    { value: "image", label: "Hình ảnh" },
                    { value: "pdf", label: "PDF" },
                  ]}
                />
              </Form.Item>
              {/* Hidden field để form validation pass khi upload method */}
              <Form.Item name="media_url" hidden>
                <Input />
              </Form.Item>
            </>
          )}

          <Form.Item name="duration_seconds" label="Thời lượng (giây)">
            <Input
              type="number"
              min={0}
              placeholder="Ví dụ: 180 (cho video/audio)"
            />
          </Form.Item>
          <Form.Item name="total_pages" label="Số trang (PDF)">
            <Input
              type="number"
              min={0}
              placeholder="Ví dụ: 12 (cho tài liệu PDF)"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal để xem PDF/Image/Video */}
      <Modal
        title="Xem nội dung"
        open={viewModalOpen}
        onCancel={() => {
          setViewModalOpen(false);
          // Reset URL và type khi đóng modal
          setTimeout(() => {
            setViewUrl("");
            setViewType("pdf");
          }, 300);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => {
            setViewModalOpen(false);
            setTimeout(() => {
                setViewUrl("");
                setViewType("pdf");
            }, 300);
            }}
          >
            Đóng
          </Button>,
          <Button
            key="download"
            type="primary"
            onClick={() => {
              window.open(viewUrl, "_blank");
            }}
          >
            Tải xuống
          </Button>,
        ]}
        width={900}
        style={{ top: 20 }}
        destroyOnClose={true}
      >
        <div
          style={{ minHeight: "600px", maxHeight: "80vh", overflow: "auto" }}
          key={viewUrl}
        >
          {viewType === "pdf" ? (
            <object
              key={`pdf-${viewUrl}`}
              data={formatPdfUrl(viewUrl)}
              type="application/pdf"
              width="100%"
              height="600px"
              style={{ border: "none" }}
            >
              <iframe
                key={`iframe-${viewUrl}`}
                src={formatPdfUrl(viewUrl)}
                width="100%"
                height="600px"
                style={{ border: "none" }}
                title="PDF Viewer"
              />
              <p>
                Trình duyệt của bạn không hỗ trợ hiển thị PDF.{" "}
                <a href={viewUrl} target="_blank" rel="noopener noreferrer">
                  Tải xuống PDF
                </a>
              </p>
            </object>
          ) : viewType === "video" ? (
            <video
              key={`video-${viewUrl}`}
              src={viewUrl}
              controls
              style={{ width: "100%", maxHeight: "600px" }}
            >
              Trình duyệt của bạn không hỗ trợ video.
            </video>
          ) : (
            <img
              key={`image-${viewUrl}`}
              src={viewUrl}
              alt="Preview"
              style={{
                width: "100%",
                height: "auto",
                maxHeight: "600px",
                objectFit: "contain",
              }}
            />
          )}
        </div>
      </Modal>
    </Card>
  );
};

const LessonContentPage: React.FC = () => {
  const params = useParams();
  const lessonId = Number(params.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý nội dung bài học</h1>
        <p className="text-gray-600">Bài học #{lessonId}</p>
      </div>

      <Tabs
        defaultActiveKey="media"
        items={[
          {
            key: "media",
            label: "Tư liệu / Đa phương tiện",
            children: <MediaTab lessonId={lessonId} />,
          },
          {
            key: "vocab",
            label: "Từ vựng",
            children: <VocabTab lessonId={lessonId} />,
          },
          {
            key: "listening",
            label: "Nghe",
            children: <ListeningTab lessonId={lessonId} />,
          },
          {
            key: "quiz",
            label: "Quiz",
            children: <QuizTab lessonId={lessonId} />,
          },
          {
            key: "writing",
            label: "Viết",
            children: <WritingTab lessonId={lessonId} />,
          },
        ]}
      />
    </div>
  );
};

export default LessonContentPage;

const VocabTab: React.FC<{ lessonId: number }> = ({ lessonId }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const [audioFile, setAudioFile] = React.useState<File | null>(null);
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [audioUploaded, setAudioUploaded] = React.useState<boolean>(false);
  const [imageUploaded, setImageUploaded] = React.useState<boolean>(false);
  const [viewModalOpen, setViewModalOpen] = React.useState(false);
  const [viewUrl, setViewUrl] = React.useState<string>("");
  const [viewType, setViewType] = React.useState<"audio" | "image">("audio");
  const audioInputRef = React.useRef<HTMLInputElement>(null);
  const imageInputRef = React.useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-vocab", lessonId],
    queryFn: () => lessonsApi.getVocabularies(lessonId),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setAudioFile(null);
    setImageFile(null);
    setAudioUploaded(false);
    setImageUploaded(false);
    setIsModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.setFieldsValue(record);
    setAudioFile(null);
    setImageFile(null);
    setAudioUploaded(!!record.audio_url);
    setImageUploaded(!!record.image_url);
    setIsModalOpen(true);
  };

  const uploadAudioMutation = useMutation({
    mutationFn: (file: File) =>
      lessonsApi.uploadVocabularyAudio(lessonId, file),
    onSuccess: (data) => {
      form.setFieldsValue({ audio_url: data.url });
      setAudioUploaded(true);
      message.success("Đã tải lên audio thành công");
    },
    onError: () => {
      message.error("Tải lên audio thất bại");
    },
  });

  const uploadImageMutation = useMutation({
    mutationFn: (file: File) =>
      lessonsApi.uploadVocabularyImage(lessonId, file),
    onSuccess: (data) => {
      form.setFieldsValue({ image_url: data.url });
      setImageUploaded(true);
      message.success("Đã tải lên hình ảnh thành công");
    },
    onError: () => {
      message.error("Tải lên hình ảnh thất bại");
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) =>
      lessonsApi.createVocabulary(lessonId, payload),
    onSuccess: () => {
      message.success("Thêm từ vựng thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-vocab", lessonId] });
      setIsModalOpen(false);
      form.resetFields();
      setAudioFile(null);
      setImageFile(null);
      setAudioUploaded(false);
      setImageUploaded(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ vocabId, data }: { vocabId: number; data: any }) =>
      lessonsApi.updateVocabulary(vocabId, data),
    onSuccess: () => {
      message.success("Cập nhật từ vựng thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-vocab", lessonId] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
      setAudioFile(null);
      setImageFile(null);
      setAudioUploaded(false);
      setImageUploaded(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (vocabId: number) => lessonsApi.deleteVocabulary(vocabId),
    onSuccess: () => {
      message.success("Xóa từ vựng thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-vocab", lessonId] });
    },
  });

  const handleAudioSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log(
        "📁 [handleAudioSelect] File selected:",
        file.name,
        `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
      );
      
      if (!file.type.startsWith("audio/")) {
        console.error("❌ [handleAudioSelect] Not an audio file:", file.type);
        message.error("File phải là audio", 3);
        if (audioInputRef.current) {
          audioInputRef.current.value = "";
        }
        return;
      }
      
      // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
      const fileSizeMB = file.size / (1024 * 1024);
      const maxSizeMB = 10;
      
      console.log(
        `🔍 [handleAudioSelect] File size check: ${fileSizeMB.toFixed(
          2
        )} MB vs ${maxSizeMB} MB limit`
      );
      
      if (fileSizeMB > maxSizeMB) {
        const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
          2
        )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
        console.error("❌ [handleAudioSelect] File too large:", errorMsg);
        message.error(errorMsg, 5); // Hiển thị 5 giây
        if (audioInputRef.current) {
          audioInputRef.current.value = "";
        }
        return;
      }
      
      console.log("✅ [handleAudioSelect] File size OK, proceeding...");
      
      setAudioFile(file);
      setAudioUploaded(false);
      // Reset URL khi chọn file mới
      form.setFieldsValue({ audio_url: "" });
    }
    // Reset input để có thể chọn lại file cùng tên
    if (audioInputRef.current) {
      audioInputRef.current.value = "";
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log(
        "📁 [handleImageSelect] File selected:",
        file.name,
        `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
      );
      
      if (!file.type.startsWith("image/")) {
        console.error("❌ [handleImageSelect] Not an image file:", file.type);
        message.error("File phải là hình ảnh", 3);
        if (imageInputRef.current) {
          imageInputRef.current.value = "";
        }
        return;
      }
      
      // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
      const fileSizeMB = file.size / (1024 * 1024);
      const maxSizeMB = 10;
      
      console.log(
        `🔍 [handleImageSelect] File size check: ${fileSizeMB.toFixed(
          2
        )} MB vs ${maxSizeMB} MB limit`
      );
      
      if (fileSizeMB > maxSizeMB) {
        const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
          2
        )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
        console.error("❌ [handleImageSelect] File too large:", errorMsg);
        message.error(errorMsg, 5); // Hiển thị 5 giây
        if (imageInputRef.current) {
          imageInputRef.current.value = "";
        }
        return;
      }
      
      console.log("✅ [handleImageSelect] File size OK, proceeding...");
      
      setImageFile(file);
      setImageUploaded(false);
      // Reset URL khi chọn file mới
      form.setFieldsValue({ image_url: "" });
    }
    // Reset input để có thể chọn lại file cùng tên
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  const handleUploadAudio = () => {
    if (!audioFile) {
      console.warn("⚠️ [handleUploadAudio] No file selected");
      message.warning("Chưa có file audio để upload", 3);
      return;
    }
    
    console.log("📤 [handleUploadAudio] Starting upload for:", audioFile.name);
    
    // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
    const fileSizeMB = audioFile.size / (1024 * 1024);
    const maxSizeMB = 10;
    
    console.log(
      `🔍 [handleUploadAudio] File size check: ${fileSizeMB.toFixed(
        2
      )} MB vs ${maxSizeMB} MB limit`
    );
    
    if (fileSizeMB > maxSizeMB) {
      const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
        2
      )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
      console.error("❌ [handleUploadAudio] File too large:", errorMsg);
      message.error(errorMsg, 5); // Hiển thị 5 giây
      return;
    }
    
    console.log("✅ [handleUploadAudio] File size OK, starting upload...");
    uploadAudioMutation.mutate(audioFile);
  };

  const handleUploadImage = () => {
    if (!imageFile) {
      console.warn("⚠️ [handleUploadImage] No file selected");
      message.warning("Chưa có file hình ảnh để upload", 3);
      return;
    }
    
    console.log("📤 [handleUploadImage] Starting upload for:", imageFile.name);
    
    // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
    const fileSizeMB = imageFile.size / (1024 * 1024);
    const maxSizeMB = 10;
    
    console.log(
      `🔍 [handleUploadImage] File size check: ${fileSizeMB.toFixed(
        2
      )} MB vs ${maxSizeMB} MB limit`
    );
    
    if (fileSizeMB > maxSizeMB) {
      const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
        2
      )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
      console.error("❌ [handleUploadImage] File too large:", errorMsg);
      message.error(errorMsg, 5); // Hiển thị 5 giây
      return;
    }
    
    console.log("✅ [handleUploadImage] File size OK, starting upload...");
    uploadImageMutation.mutate(imageFile);
  };

  const handleRemoveAudio = () => {
    setAudioFile(null);
    setAudioUploaded(false);
    form.setFieldsValue({ audio_url: "" });
    if (audioInputRef.current) {
      audioInputRef.current.value = "";
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImageUploaded(false);
    form.setFieldsValue({ image_url: "" });
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  const handleViewAudio = (url: string) => {
    setViewUrl(url);
    setViewType("audio");
    setViewModalOpen(true);
  };

  const handleViewImage = (url: string) => {
    setViewUrl(url);
    setViewType("image");
    setViewModalOpen(true);
  };

  const onSubmit = (values: any) => {
    if (editing)
      updateMutation.mutate({ vocabId: editing.vocab_id, data: values });
    else createMutation.mutate(values);
  };

  return (
    <Card
      title={
        <div className="flex justify-between items-center">
          <span>Từ vựng</span>
          <Button type="primary" onClick={openCreate}>
            Thêm từ
          </Button>
        </div>
      }
    >
      <Table
        loading={isLoading}
        rowKey={(r: any) => r.vocab_id}
        dataSource={(data as any) || []}
        columns={[
          { title: "Từ", dataIndex: "word" },
          { title: "Phiên âm", dataIndex: "phonetic" },
          { title: "Nghĩa", dataIndex: "meaning", ellipsis: true },
          { title: "Ví dụ", dataIndex: "example", ellipsis: true },
          {
            title: "Audio",
            render: (record: any) =>
              record.audio_url ? (
                <Button
                  type="link"
                  size="small"
                  onClick={() => handleViewAudio(record.audio_url)}
                >
                  Nghe
                </Button>
              ) : (
                <span style={{ color: "#999" }}>—</span>
            ),
            width: 80,
          },
          {
            title: "Hình ảnh",
            render: (record: any) =>
              record.image_url ? (
                <Button
                  type="link"
                  size="small"
                  onClick={() => handleViewImage(record.image_url)}
                >
                  Xem
                </Button>
              ) : (
                <span style={{ color: "#999" }}>—</span>
            ),
            width: 100,
          },
          {
            title: "Hành động",
            render: (record: any) => (
              <Space>
                <Button type="link" onClick={() => openEdit(record)}>
                  Sửa
                </Button>
                <Popconfirm
                  title="Xóa từ này?"
                  onConfirm={() => deleteMutation.mutate(record.vocab_id)}
                >
                  <Button type="link" danger>
                    Xóa
                  </Button>
                </Popconfirm>
              </Space>
            ),
            width: 150,
          },
        ]}
        pagination={false}
      />

      <Modal
        title={editing ? "Cập nhật từ vựng" : "Thêm từ vựng"}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
        }}
        onOk={() => form.submit()}
        okText={editing ? "Cập nhật" : "Thêm mới"}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item name="word" label="Từ" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phonetic" label="Phiên âm">
            <Input />
          </Form.Item>
          <Form.Item name="meaning" label="Nghĩa">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="example" label="Ví dụ">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="audio_url" label="Audio URL">
            <Input
              placeholder="URL audio hoặc tải lên file"
              value={form.getFieldValue("audio_url")}
              onChange={(e) =>
                form.setFieldsValue({ audio_url: e.target.value })
              }
            />
            <div style={{ marginTop: 8 }}>
              <Space>
                <Button onClick={() => audioInputRef.current?.click()}>
                  Chọn file
                </Button>
                {audioFile && (
                  <>
                    <Space direction="vertical" style={{ width: "100%" }}>
                      <Space>
                        <span style={{ fontSize: 12, color: "#666" }}>
                          {audioFile.name} {audioUploaded && "(Đã upload)"}
                        </span>
                        <Button
                          type="primary"
                          onClick={handleUploadAudio}
                          loading={uploadAudioMutation.isPending}
                          disabled={audioUploaded}
                        >
                          Upload
                        </Button>
                        <Button danger size="small" onClick={handleRemoveAudio}>
                          Xóa file
                        </Button>
                      </Space>
                      {audioUploaded && form.getFieldValue("audio_url") && (
                        <div style={{ marginTop: 8 }}>
                          <div
                            style={{
                              fontSize: 12,
                              color: "#666",
                              marginBottom: 4,
                            }}
                          >
                            <strong>Đường dẫn đã upload:</strong>
                          </div>
                          <Input.TextArea
                            value={form.getFieldValue("audio_url")}
                            readOnly
                            rows={2}
                            style={{ 
                              fontSize: 11, 
                              fontFamily: "monospace",
                              backgroundColor: "#f5f5f5",
                              cursor: "text",
                            }}
                            onClick={(e) => {
                              (e.target as HTMLTextAreaElement).select();
                            }}
                          />
                        </div>
                      )}
                    </Space>
                  </>
                )}
              </Space>
            </div>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              style={{ display: "none" }}
              onChange={handleAudioSelect}
            />
          </Form.Item>
          <Form.Item name="image_url" label="Image URL">
            <Input
              placeholder="URL hình ảnh hoặc tải lên file"
              value={form.getFieldValue("image_url")}
              onChange={(e) =>
                form.setFieldsValue({ image_url: e.target.value })
              }
            />
            <div style={{ marginTop: 8 }}>
              <Space>
                <Button onClick={() => imageInputRef.current?.click()}>
                  Chọn file
                </Button>
                {imageFile && (
                  <>
                    <Space direction="vertical" style={{ width: "100%" }}>
                      <Space>
                        <span style={{ fontSize: 12, color: "#666" }}>
                          {imageFile.name} {imageUploaded && "(Đã upload)"}
                        </span>
                        <Button
                          type="primary"
                          onClick={handleUploadImage}
                          loading={uploadImageMutation.isPending}
                          disabled={imageUploaded}
                        >
                          Upload
                        </Button>
                        <Button danger size="small" onClick={handleRemoveImage}>
                          Xóa file
                        </Button>
                      </Space>
                      {imageUploaded && form.getFieldValue("image_url") && (
                        <div style={{ marginTop: 8 }}>
                          <div
                            style={{
                              fontSize: 12,
                              color: "#666",
                              marginBottom: 4,
                            }}
                          >
                            <strong>Đường dẫn đã upload:</strong>
                          </div>
                          <Input.TextArea
                            value={form.getFieldValue("image_url")}
                            readOnly
                            rows={2}
                            style={{ 
                              fontSize: 11, 
                              fontFamily: "monospace",
                              backgroundColor: "#f5f5f5",
                              cursor: "text",
                            }}
                            onClick={(e) => {
                              (e.target as HTMLTextAreaElement).select();
                            }}
                          />
                        </div>
                      )}
                    </Space>
                  </>
                )}
              </Space>
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleImageSelect}
            />
          </Form.Item>
          <Form.Item name="part_of_speech" label="Loại từ">
            <Input placeholder="danh từ, động từ, tính từ..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={viewType === "audio" ? "Nghe audio" : "Xem hình ảnh"}
        open={viewModalOpen}
        onCancel={() => {
          setViewModalOpen(false);
          setTimeout(() => {
            setViewUrl("");
            setViewType("audio");
          }, 300);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => {
            setViewModalOpen(false);
            setTimeout(() => {
                setViewUrl("");
                setViewType("audio");
            }, 300);
            }}
          >
            Đóng
          </Button>,
          <Button
            key="download"
            type="primary"
            onClick={() => {
              window.open(viewUrl, "_blank");
            }}
          >
            Tải xuống
          </Button>,
        ]}
        width={viewType === "audio" ? 500 : 800}
        style={{ top: 20 }}
        destroyOnClose={true}
      >
        <div
          style={{ minHeight: "300px", maxHeight: "80vh", overflow: "auto" }}
          key={viewUrl}
        >
          {viewType === "audio" ? (
            <audio
              key={`audio-${viewUrl}`}
              src={viewUrl}
              controls
              style={{ width: "100%" }}
            >
              Trình duyệt của bạn không hỗ trợ audio.
            </audio>
          ) : (
            <img
              key={`image-${viewUrl}`}
              src={viewUrl}
              alt="Preview"
              style={{
                width: "100%",
                height: "auto",
                maxHeight: "600px",
                objectFit: "contain",
              }}
            />
          )}
        </div>
      </Modal>
    </Card>
  );
};

const WritingTab: React.FC<{ lessonId: number }> = ({ lessonId }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const [subsOpen, setSubsOpen] = React.useState(false);
  const [selectedExercise, setSelectedExercise] = React.useState<any | null>(
    null
  );
  const [gradeModalOpen, setGradeModalOpen] = React.useState(false);
  const [gradingItem, setGradingItem] = React.useState<any | null>(null);
  const [gradeForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-writing", lessonId],
    queryFn: () => lessonsApi.getWritingExercises(lessonId),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ order_index: 0 });
    setIsModalOpen(true);
  };
  const openEdit = (record: any) => {
    setEditing(record);
    setIsModalOpen(true);
    form.setFieldsValue(record);
  };

  const createMutation = useMutation({
    mutationFn: (payload: any) => {
      const processedPayload = {
        ...payload,
        word_limit: payload.word_limit ? Number(payload.word_limit) : undefined,
        order_index:
          payload.order_index === undefined ||
          payload.order_index === null ||
          payload.order_index === ""
            ? undefined
            : Number(payload.order_index),
      };
      return lessonsApi.createWritingExercise(lessonId, processedPayload);
    },
    onSuccess: () => {
      message.success("Thêm bài viết thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-writing", lessonId] });
      setIsModalOpen(false);
      form.resetFields();
    },
    onError: (error: any) => {
      console.error("Error creating writing exercise:", error);
      message.error(
        error?.response?.data?.message ||
          "Không thể thêm bài viết. Vui lòng thử lại."
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ exerciseId, data }: { exerciseId: number; data: any }) => {
      const processedData = {
        ...data,
        word_limit: data.word_limit ? Number(data.word_limit) : undefined,
        order_index:
          data.order_index === undefined ||
          data.order_index === null ||
          data.order_index === ""
            ? undefined
            : Number(data.order_index),
      };
      return lessonsApi.updateWritingExercise(exerciseId, processedData);
    },
    onSuccess: () => {
      message.success("Cập nhật bài viết thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-writing", lessonId] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
    onError: (error: any) => {
      console.error("Error updating writing exercise:", error);
      message.error(
        error?.response?.data?.message ||
          "Không thể cập nhật bài viết. Vui lòng thử lại."
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (exerciseId: number) =>
      lessonsApi.deleteWritingExercise(exerciseId),
    onSuccess: () => {
      message.success("Xóa bài viết thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-writing", lessonId] });
    },
  });

  const onSubmit = (values: any) => {
    if (editing)
      updateMutation.mutate({ exerciseId: editing.exercise_id, data: values });
    else createMutation.mutate(values);
  };

  return (
    <Card
      title={
        <div className="flex justify-between items-center">
          <span>Viết</span>
          <Button type="primary" onClick={openCreate}>
            Thêm bài viết
          </Button>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <Table
          loading={isLoading}
          rowKey={(r: any) => r.exercise_id}
          dataSource={(data as any) || []}
          columns={[
            { title: "Tiêu đề", dataIndex: "title", width: 200 },
            {
              title: "Đề bài",
              dataIndex: "prompt",
              ellipsis: true,
              width: 500,
            },
            { title: "Giới hạn từ", dataIndex: "word_limit", width: 120 },
            { title: "Thứ tự", dataIndex: "order_index", width: 100 },
            {
              title: "Hành động",
              fixed: "right" as const,
              render: (record: any) => (
                <Space>
                  <Button
                    size="small"
                    onClick={() => {
                      setSelectedExercise(record);
                      setSubsOpen(true);
                    }}
                  >
                    Xem bài nộp
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    onClick={() => openEdit(record)}
                  >
                    Sửa
                  </Button>
                  <Popconfirm
                    title="Xóa bài viết này?"
                    onConfirm={() => deleteMutation.mutate(record.exercise_id)}
                  >
                    <Button type="link" danger size="small">
                      Xóa
                    </Button>
                  </Popconfirm>
                </Space>
              ),
              width: 200,
            },
          ]}
          pagination={false}
          scroll={{ x: 1000 }}
        />
      </div>

      <Modal
        title={editing ? "Cập nhật bài viết" : "Thêm bài viết"}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
        }}
        onOk={() => form.submit()}
        okText={editing ? "Cập nhật" : "Thêm mới"}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item name="title" label="Tiêu đề" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="prompt" label="Đề bài" rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="sample_answer" label="Bài mẫu">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="word_limit" label="Giới hạn từ">
            <Input type="number" min={0} />
          </Form.Item>
          <Form.Item
            name="order_index"
            label="Thứ tự hiển thị"
            initialValue={0}
          >
            <Input type="number" min={0} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          selectedExercise ? `Bài nộp - ${selectedExercise.title}` : "Bài nộp"
        }
        open={subsOpen}
        onCancel={() => {
          setSubsOpen(false);
          setSelectedExercise(null);
        }}
        footer={null}
        width={900}
      >
        {selectedExercise && (
          <WritingSubmissions
            exerciseId={selectedExercise.exercise_id}
            onGrade={(item: any) => {
              setGradingItem(item);
              setGradeModalOpen(true);
              gradeForm.setFieldsValue({
                grade: item.grade || 0,
                feedback: item.feedback || "",
              });
            }}
          />
        )}
      </Modal>

      <Modal
        title="Chấm bài viết"
        open={gradeModalOpen}
        onCancel={() => {
          setGradeModalOpen(false);
          setGradingItem(null);
        }}
        onOk={() => gradeForm.submit()}
        okText="Lưu điểm"
      >
        <Form
          form={gradeForm}
          layout="vertical"
          onFinish={(values) => {
          if (!gradingItem) return;
            (
              lessonsApi.gradeWritingSubmission(gradingItem.submission_id, {
                grade: Number(values.grade || 0),
                feedback: values.feedback || "",
              }) as any
            ).then(() => {
              message.success("Đã chấm bài");
              queryClient.invalidateQueries({
                queryKey: ["writing-subs", selectedExercise?.exercise_id],
              });
              setGradeModalOpen(false);
            });
          }}
        >
          <Form.Item name="grade" label="Điểm" rules={[{ required: true }]}>
            <Input type="number" min={0} max={100} />
          </Form.Item>
          <Form.Item name="feedback" label="Nhận xét">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

const WritingSubmissions: React.FC<{
  exerciseId: number;
  onGrade: (item: any) => void;
}> = ({ exerciseId, onGrade }) => {
  const [statusFilter, setStatusFilter] = React.useState<string | undefined>(
    undefined
  );
  const { data, isLoading } = useQuery({
    queryKey: ["writing-subs", exerciseId],
    queryFn: () => lessonsApi.getWritingSubmissions(exerciseId),
  });
  const list = (data as any) || [];
  const filtered = statusFilter
    ? list.filter((i: any) => i.status === statusFilter)
    : list;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Select
          allowClear
          placeholder="Lọc trạng thái"
          style={{ width: 200 }}
          value={statusFilter}
          onChange={(v) => setStatusFilter(v)}
          options={[
            { value: "submitted", label: "submitted" },
            { value: "reviewed", label: "reviewed" },
            { value: "resubmitted", label: "resubmitted" },
          ]}
        />
      </div>
      <Table
        loading={isLoading}
        rowKey={(r: any) => r.submission_id}
        dataSource={filtered}
        columns={[
          { title: "Submission ID", dataIndex: "submission_id", width: 120 },
          { title: "Học viên", dataIndex: "user_id", width: 120 },
          { title: "Điểm", dataIndex: "grade", width: 100 },
          { title: "Trạng thái", dataIndex: "status", width: 140 },
          {
            title: "Nộp lúc",
            dataIndex: "submitted_at",
            width: 180,
            render: (value: string) => formatLessonTimestamp(value),
          },
          {
            title: "Chấm lúc",
            dataIndex: "graded_at",
            width: 180,
            render: (value: string) => formatLessonTimestamp(value),
          },
          {
            title: "File",
            dataIndex: "file_url",
            width: 140,
            render: (url: string) =>
              url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  Xem tệp
                </a>
              ) : (
                "-"
              ),
          },
          { title: "Nội dung", dataIndex: "content", ellipsis: true },
          {
            title: "Hành động",
            width: 160,
            render: (record: any) => (
              <Space>
                <Button onClick={() => onGrade(record)}>Chấm</Button>
              </Space>
            ),
          },
        ]}
        pagination={false}
      />
    </div>
  );
};

const QuizTab: React.FC<{ lessonId: number }> = ({ lessonId }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();

  // Small helper component to preview and drag-drop reorder 'ordering' items
  const OrderingPreview: React.FC<{ form: any }> = ({ form }) => {
    const value = Form.useWatch("orderingItems", form) as string;
    const [items, setItems] = React.useState<string[]>([]);
    const draggingIndexRef = React.useRef<number | null>(null);

    React.useEffect(() => {
      const list = String(value || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      setItems(list);
    }, [value]);

    const onDragStart = (index: number) => (e: React.DragEvent) => {
      draggingIndexRef.current = index;
      e.dataTransfer.effectAllowed = "move";
    };

    const onDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    };

    const onDrop = (index: number) => (e: React.DragEvent) => {
      e.preventDefault();
      const from = draggingIndexRef.current;
      draggingIndexRef.current = null;
      if (from == null || from === index) return;
      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(index, 0, moved);
      setItems(next);
      form.setFieldsValue({ orderingItems: next.join("\n") });
    };

    if (!items.length) return null;

    return (
      <div className="space-y-2">
        <div className="text-sm text-gray-500">Kéo thả để sắp xếp:</div>
        <div className="border rounded p-2">
          {items.map((it, idx) => (
            <div
              key={idx}
              draggable
              onDragStart={onDragStart(idx)}
              onDragOver={onDragOver}
              onDrop={onDrop(idx)}
              className="flex items-center justify-between px-2 py-1 mb-2 rounded border bg-white cursor-move"
            >
              <span className="text-gray-700">
                {idx + 1}. {it}
              </span>
              <span className="text-gray-400 text-xs">Drag</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-quiz", lessonId],
    queryFn: () => lessonsApi.getQuizzes(lessonId),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    const count = Array.isArray(data) ? data.length : 0;
    form.setFieldsValue({
      question_type: "multiple_choice",
      order_index: count,
    });
    setIsModalOpen(true);
  };
  const openEdit = (record: any) => {
    setEditing(record);
    setIsModalOpen(true);
    form.setFieldsValue({
    question: record.question,
      question_type: record.question_type || "multiple_choice",
    explanation: record.explanation,
    order_index: record.order_index || 0,
    // multiple_choice
      optionA: Array.isArray(record.options) ? record.options[0] || "" : "",
      optionB: Array.isArray(record.options) ? record.options[1] || "" : "",
      optionC: Array.isArray(record.options) ? record.options[2] || "" : "",
      optionD: Array.isArray(record.options) ? record.options[3] || "" : "",
    correct_indices: (() => {
        const opts: string[] = Array.isArray(record.options)
          ? record.options
          : [];
        const correct: string[] = Array.isArray(record.correct_answer)
          ? record.correct_answer
          : [];
      return correct
        .map((ans) => opts.findIndex((o) => o === ans))
        .filter((i) => i >= 0);
    })(),
    // fill_blank
      fillAnswers: Array.isArray(record.correct_answer)
        ? record.correct_answer.join("\n")
        : "",
      fillOptions: Array.isArray(record.options)
        ? record.options.join("\n")
        : "",
    // ordering
      orderingItems: Array.isArray(record.options)
        ? record.options.join("\n")
        : "",
    });
  };

  const createMutation = useMutation({
    mutationFn: async (values: any) => {
      const payload: any = {
        question: values.question,
        question_type: values.question_type,
        explanation: values.explanation,
        order_index: Number(values.order_index || 0),
      };
      if (values.question_type === "multiple_choice") {
        const options = [
          values.optionA,
          values.optionB,
          values.optionC,
          values.optionD,
        ]
          .map((t: string) => (t || "").trim())
          .filter((t: string) => t !== "");
        const indices: number[] = Array.isArray(values.correct_indices)
          ? values.correct_indices
          : [];
        const correct_answer = indices
          .map((i) => options[i])
          .filter((v) => typeof v === "string" && v.length > 0);
        payload.options = options;
        payload.correct_answer = correct_answer;
      } else if (values.question_type === "fill_blank") {
        const correct_answer = String(values.fillAnswers || "")
          .split(/\r?\n|;|,/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        const options = String(values.fillOptions || "")
          .split(/\r?\n|;|,/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        payload.options = options;
        payload.correct_answer = correct_answer;
      } else if (values.question_type === "ordering") {
        const items = String(values.orderingItems || "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        payload.options = items;
        payload.correct_answer = items; // đúng thứ tự chính là mảng items
      }
      await lessonsApi.createQuiz(lessonId, payload);
    },
    onSuccess: () => {
      message.success("Thêm quiz thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-quiz", lessonId] });
      setIsModalOpen(false);
      form.resetFields();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ quizId, values }: { quizId: number; values: any }) => {
      const payload: any = {
        question: values.question,
        question_type: values.question_type,
        explanation: values.explanation,
        order_index: Number(values.order_index || 0),
      };
      if (values.question_type === "multiple_choice") {
        const options = [
          values.optionA,
          values.optionB,
          values.optionC,
          values.optionD,
        ]
          .map((t: string) => (t || "").trim())
          .filter((t: string) => t !== "");
        const indices: number[] = Array.isArray(values.correct_indices)
          ? values.correct_indices
          : [];
        const correct_answer = indices
          .map((i) => options[i])
          .filter((v) => typeof v === "string" && v.length > 0);
        payload.options = options;
        payload.correct_answer = correct_answer;
      } else if (values.question_type === "fill_blank") {
        const correct_answer = String(values.fillAnswers || "")
          .split(/\r?\n|;|,/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        const options = String(values.fillOptions || "")
          .split(/\r?\n|;|,/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        payload.options = options;
        payload.correct_answer = correct_answer;
      } else if (values.question_type === "ordering") {
        const items = String(values.orderingItems || "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        payload.options = items;
        payload.correct_answer = items;
      }
      await lessonsApi.updateQuiz(quizId, payload);
    },
    onSuccess: () => {
      message.success("Cập nhật quiz thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-quiz", lessonId] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (quizId: number) => lessonsApi.deleteQuiz(quizId),
    onSuccess: () => {
      message.success("Xóa quiz thành công");
      queryClient.invalidateQueries({ queryKey: ["lesson-quiz", lessonId] });
    },
  });

  const onSubmit = (values: any) => {
    if (editing) updateMutation.mutate({ quizId: editing.quiz_id, values });
    else createMutation.mutate(values);
  };

  return (
    <Card
      title={
        <div className="flex justify-between items-center">
          <span>Quiz</span>
          <Button type="primary" onClick={openCreate}>
            Thêm quiz
          </Button>
        </div>
      }
    >
      <Table
        loading={isLoading}
        rowKey={(r: any) => r.quiz_id}
        dataSource={Array.isArray(data) ? data : []}
        columns={[
          { title: "Câu hỏi", dataIndex: "question" },
          { title: "Giải thích", dataIndex: "explanation", ellipsis: true },
          { title: "Thứ tự", dataIndex: "order_index", width: 90 },
          {
            title: "Tuỳ chọn",
            render: (record: any) => (
              <div className="flex flex-wrap gap-2">
                {(Array.isArray(record.options) ? record.options : []).map(
                  (opt: string, idx: number) => {
                    const isCorrect = Array.isArray(record.correct_answer)
                      ? record.correct_answer.includes(opt)
                      : false;
                  return (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded border ${
                          isCorrect
                            ? "border-green-500 text-green-600"
                            : "border-gray-300"
                        }`}
                      >
                        {opt || `Option ${idx + 1}`}
                      </span>
                  );
                  }
                )}
              </div>
            ),
          },
          {
            title: "Hành động",
            width: 160,
            render: (record: any) => (
              <Space>
                <Button type="link" onClick={() => openEdit(record)}>
                  Sửa
                </Button>
                <Popconfirm
                  title="Xóa quiz này?"
                  onConfirm={() => deleteMutation.mutate(record.quiz_id)}
                >
                  <Button type="link" danger>
                    Xóa
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        pagination={false}
      />

      <Modal
        title={editing ? "Cập nhật quiz" : "Thêm quiz"}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
        }}
        onOk={() => form.submit()}
        okText={editing ? "Cập nhật" : "Thêm mới"}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item name="question_type" label="Loại câu hỏi">
            <Select
              options={[
                { value: "multiple_choice", label: "Trắc nghiệm" },
                { value: "fill_blank", label: "Điền vào chỗ trống" },
                { value: "ordering", label: "Sắp xếp thứ tự" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="question"
            label="Câu hỏi"
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="explanation" label="Giải thích">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="order_index" label="Thứ tự">
            <Input type="number" min={0} />
          </Form.Item>
          {/* multiple_choice */}
          {(Form.useWatch("question_type", form) || "multiple_choice") ===
            "multiple_choice" && (
            <Card size="small" title="Tuỳ chọn trắc nghiệm">
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="optionA" label="A">
                  <Input />
                </Form.Item>
                <Form.Item name="optionB" label="B">
                  <Input />
                </Form.Item>
                <Form.Item name="optionC" label="C">
                  <Input />
                </Form.Item>
                <Form.Item name="optionD" label="D">
                  <Input />
                </Form.Item>
              </div>
              <Form.Item
                name="correct_indices"
                label="Đáp án đúng (có thể chọn nhiều)"
              >
                <Select
                  mode="multiple"
                  options={[
                    { value: 0, label: "A" },
                    { value: 1, label: "B" },
                    { value: 2, label: "C" },
                    { value: 3, label: "D" },
                  ]}
                  placeholder="Chọn một hoặc nhiều đáp án đúng"
                />
              </Form.Item>
            </Card>
          )}
          {/* fill_blank */}
          {(Form.useWatch("question_type", form) || "multiple_choice") ===
            "fill_blank" && (
            <Card size="small" title="Đáp án đúng (mỗi dòng một đáp án)">
              <Form.Item name="fillAnswers" label="Các đáp án đúng">
                <Input.TextArea
                  rows={5}
                  placeholder="Ví dụ:\nNew York\nSan Francisco\nLos Angeles"
                />
              </Form.Item>
              <Form.Item
                name="fillOptions"
                label="Gợi ý (tùy chọn) — mỗi dòng một mục"
              >
                <Input.TextArea
                  rows={4}
                  placeholder="Ví dụ:\nHi\nHello\nGoodbye"
                />
              </Form.Item>
            </Card>
          )}
          {/* ordering */}
          {(Form.useWatch("question_type", form) || "multiple_choice") ===
            "ordering" && (
            <Card
              size="small"
              title="Các mục theo đúng thứ tự (mỗi dòng một mục)"
            >
              <Form.Item name="orderingItems" label="Danh sách mục">
                <Input.TextArea
                  rows={4}
                  placeholder="Ví dụ:\nBước 1\nBước 2\nBước 3"
                />
              </Form.Item>
              <OrderingPreview form={form} />
            </Card>
          )}
        </Form>
      </Modal>
    </Card>
  );
};

// (removed) Pronunciation tab - deprecated
const ListeningTab: React.FC<{ lessonId: number }> = ({ lessonId }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const [audioFile, setAudioFile] = React.useState<File | null>(null);
  const [audioUploaded, setAudioUploaded] = React.useState<boolean>(false);
  const [viewModalOpen, setViewModalOpen] = React.useState(false);
  const [viewUrl, setViewUrl] = React.useState<string>("");
  const audioInputRef = React.useRef<HTMLInputElement>(null);
  const [questionDrawerOpen, setQuestionDrawerOpen] = React.useState(false);
  const [selectedExercise, setSelectedExercise] = React.useState<any | null>(
    null
  );
  const [questionModalOpen, setQuestionModalOpen] = React.useState(false);
  const [editingQuestion, setEditingQuestion] = React.useState<any | null>(
    null
  );
  const [questionForm] = Form.useForm();
  const [questionTypeFilter, setQuestionTypeFilter] = React.useState<
    "all" | "multiple_choice" | "true_false" | "fill_blank"
  >("all");
  const [questionSearch, setQuestionSearch] = React.useState("");
  const [questionSort, setQuestionSort] = React.useState<"asc" | "desc">("asc");
  const watchedQuestion = Form.useWatch("question", questionForm);
  const watchedType = Form.useWatch("question_type", questionForm);
  const watchedOptionA = Form.useWatch("optionA", questionForm);
  const watchedOptionB = Form.useWatch("optionB", questionForm);
  const watchedOptionC = Form.useWatch("optionC", questionForm);
  const watchedOptionD = Form.useWatch("optionD", questionForm);
  const watchedCorrect = Form.useWatch("correct_answer", questionForm);
  const previewType = watchedType || "multiple_choice";
  const previewAnswers = React.useMemo(() => {
    const correctValues = Array.isArray(watchedCorrect)
      ? watchedCorrect
      : watchedCorrect
      ? [watchedCorrect]
      : [];

    if (previewType === "multiple_choice") {
      const pairs = [
        { label: "A", text: watchedOptionA },
        { label: "B", text: watchedOptionB },
        { label: "C", text: watchedOptionC },
        { label: "D", text: watchedOptionD },
      ];
      return pairs
        .filter((item) => item.text)
        .map((item) => ({
          ...item,
          correct: correctValues.includes(item.label),
        }));
    }

    if (previewType === "true_false") {
      return [
        {
          label: "Đúng",
          text: "True",
          correct: correctValues.includes("True"),
        },
        {
          label: "Sai",
          text: "False",
          correct: correctValues.includes("False"),
        },
      ];
    }

    const answers =
      typeof watchedCorrect === "string"
        ? watchedCorrect
            .split(/\r?\n|;|,/)
            .map((s) => s.trim())
            .filter(Boolean)
        : Array.isArray(watchedCorrect)
        ? watchedCorrect
        : [];
    return answers.map((text, index) => ({
      label: `Đáp án ${index + 1}`,
      text,
      correct: true,
    }));
  }, [
    previewType,
    watchedOptionA,
    watchedOptionB,
    watchedOptionC,
    watchedOptionD,
    watchedCorrect,
  ]);

  const { data, isLoading } = useQuery({
    queryKey: ["lesson-listening", lessonId],
    queryFn: () => lessonsApi.getListeningExercises(lessonId),
  });

  React.useEffect(() => {
    if (!selectedExercise || !Array.isArray(data)) return;
    const updated = data.find(
      (item: any) => item.exercise_id === selectedExercise.exercise_id
    );
    if (updated && updated !== selectedExercise) {
      setSelectedExercise(updated);
    }
  }, [data, selectedExercise]);

  const filteredQuestions = React.useMemo(() => {
    if (!selectedExercise?.listening_questions) return [];
    let result = [...selectedExercise.listening_questions];

    if (questionTypeFilter !== "all") {
      result = result.filter((q) => q.question_type === questionTypeFilter);
    }

    if (questionSearch.trim()) {
      const keyword = questionSearch.trim().toLowerCase();
      result = result.filter((q) =>
        (q.question || "").toLowerCase().includes(keyword)
      );
    }

    result.sort((a, b) => {
      const orderA = a.order_index ?? 0;
      const orderB = b.order_index ?? 0;
      return questionSort === "asc" ? orderA - orderB : orderB - orderA;
    });

    return result;
  }, [
    selectedExercise?.listening_questions,
    questionTypeFilter,
    questionSearch,
    questionSort,
  ]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setAudioFile(null);
    setAudioUploaded(false);
    setIsModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.setFieldsValue(record);
    setAudioFile(null);
    setAudioUploaded(!!record.audio_url);
    setIsModalOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: (payload: any) =>
      lessonsApi.createListeningExercise(lessonId, payload),
    onSuccess: () => {
      message.success("Thêm bài nghe thành công");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
      setIsModalOpen(false);
      form.resetFields();
      setAudioFile(null);
      setAudioUploaded(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ exerciseId, data }: { exerciseId: number; data: any }) =>
      lessonsApi.updateListeningExercise(exerciseId, data),
    onSuccess: () => {
      message.success("Cập nhật bài nghe thành công");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
      setAudioFile(null);
      setAudioUploaded(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (exerciseId: number) =>
      lessonsApi.deleteListeningExercise(exerciseId),
    onSuccess: () => {
      message.success("Xóa bài nghe thành công");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
    },
  });

  const uploadAudioMutation = useMutation({
    mutationFn: (file: File) => lessonsApi.uploadListeningAudio(lessonId, file),
    onSuccess: (data) => {
      form.setFieldsValue({ audio_url: data.url });
      setAudioUploaded(true);
      message.success("Đã tải lên audio thành công");
    },
    onError: () => {
      message.error("Tải lên audio thất bại");
    },
  });

  const openQuestionManager = (exercise: any) => {
    setSelectedExercise(exercise);
    setQuestionDrawerOpen(true);
    setEditingQuestion(null);
    questionForm.resetFields();
    setQuestionTypeFilter("all");
    setQuestionSearch("");
    setQuestionSort("asc");
  };

  const handleCreateQuestion = () => {
    if (!selectedExercise) return;
    setEditingQuestion(null);
    questionForm.resetFields();
    questionForm.setFieldsValue({
      question_type: "multiple_choice",
      correct_answer: [],
      order_index: selectedExercise.listening_questions?.length || 0,
    });
    setQuestionModalOpen(true);
  };

  const handleEditQuestion = (question: any) => {
    const type = question.question_type || "multiple_choice";
    const optionTexts = normalizeOptions(question.options);
    const formValues: any = {
      question: question.question,
      question_type: type,
      order_index: question.order_index ?? 0,
    };

    if (type === "multiple_choice") {
      formValues.optionA = optionTexts[0] || "";
      formValues.optionB = optionTexts[1] || "";
      formValues.optionC = optionTexts[2] || "";
      formValues.optionD = optionTexts[3] || "";
      const answers: string[] = Array.isArray(question.correct_answer)
        ? question.correct_answer
        : question.correct_answer
        ? [question.correct_answer]
        : [];
      const indexToLetter = ["A", "B", "C", "D"];
      formValues.correct_answer = answers
        .map((ans) => indexToLetter[optionTexts.findIndex((t) => t === ans)])
        .filter(Boolean);
    } else if (type === "true_false") {
      const val = Array.isArray(question.correct_answer)
        ? question.correct_answer[0] || "True"
        : question.correct_answer || "True";
      formValues.correct_answer = val;
    } else if (type === "fill_blank") {
      formValues.fb_options = optionTexts.join(", ");
      formValues.correct_answer = Array.isArray(question.correct_answer)
        ? question.correct_answer.join("\n")
        : question.correct_answer || "";
    }

    questionForm.setFieldsValue(formValues);
    setEditingQuestion(question);
    setQuestionModalOpen(true);
  };

  const handleSubmitQuestion = (values: any) => {
    const questionType = values.question_type || "multiple_choice";
    const payload: any = {
      question: values.question,
      question_type: questionType,
      order_index: Number(values.order_index || 0),
    };

    if (questionType === "multiple_choice") {
      const optionTexts = [
        values.optionA || "",
        values.optionB || "",
        values.optionC || "",
        values.optionD || "",
      ];
      payload.options = optionTexts;
      const selectedLetters: string[] = Array.isArray(values.correct_answer)
        ? values.correct_answer
        : values.correct_answer
        ? [values.correct_answer]
        : [];
      const letterToIndex: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
      payload.correct_answer = selectedLetters
        .map((letter) => optionTexts[letterToIndex[letter]])
        .filter((text) => text && text.length > 0);
    } else if (questionType === "true_false") {
      payload.options = ["True", "False"];
      payload.correct_answer = values.correct_answer
        ? [values.correct_answer]
        : [];
    } else if (questionType === "fill_blank") {
      const fbOpts = values.fb_options || "";
      payload.options = String(fbOpts)
        .split(",")
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0);
      const text = values.correct_answer || "";
      payload.correct_answer = String(text)
        .split(/\r?\n|;|,/)
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0);
    }

    if (editingQuestion) {
      updateQuestionMutation.mutate({
        questionId: editingQuestion.question_id,
        data: payload,
      });
    } else {
      addQuestionMutation.mutate(payload);
    }
  };
  const handleDuplicateQuestion = (question: any) => {
    const questionType = question.question_type || "multiple_choice";
    const payload: any = {
      question: question.question,
      question_type: questionType,
      order_index: (selectedExercise?.listening_questions?.length || 0) + 1,
    };

    if (questionType === "multiple_choice") {
      const optionTexts = normalizeOptions(question.options);
      payload.options = optionTexts;
      const answers = Array.isArray(question.correct_answer)
        ? question.correct_answer
        : question.correct_answer
        ? [question.correct_answer]
        : [];
      payload.correct_answer = answers;
    } else if (questionType === "true_false") {
      payload.options = ["True", "False"];
      const answers = Array.isArray(question.correct_answer)
        ? question.correct_answer
        : question.correct_answer
        ? [question.correct_answer]
        : [];
      payload.correct_answer = answers;
    } else {
      payload.options = normalizeOptions(question.options);
      const answers = Array.isArray(question.correct_answer)
        ? question.correct_answer
        : question.correct_answer
        ? [question.correct_answer]
        : [];
      payload.correct_answer = answers;
    }

    addQuestionMutation.mutate(payload);
  };

  const questionColumns = [
    {
      title: "Loại",
      dataIndex: "question_type",
      width: 150,
      render: (type: string) => {
        const option = QUESTION_TYPE_OPTIONS.find((opt) => opt.value === type);
        const color =
          type === "multiple_choice"
            ? "gold"
            : type === "true_false"
            ? "green"
            : "purple";
        return <Tag color={color}>{option?.label || type}</Tag>;
      },
    },
    {
      title: "Câu hỏi",
      dataIndex: "question",
      ellipsis: true,
      render: (value: string) => (
        <Typography.Text ellipsis={{ tooltip: value }}>{value}</Typography.Text>
      ),
    },
    {
      title: "Đáp án đúng",
      width: 240,
      render: (_: any, record: any) => (
        <Space size={[4, 4]} wrap>
          {formatCorrectAnswers(record)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
            .map((item) => (
              <Tag key={item} color="blue">
                {item}
              </Tag>
            ))}
        </Space>
      ),
    },
    {
      title: "Thứ tự",
      dataIndex: "order_index",
      width: 90,
      sorter: (a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0),
    },
    {
      title: "Hành động",
      width: 240,
      fixed: "right" as const,
      render: (record: any) => (
        <Space wrap>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEditQuestion(record)}
          >
            Sửa
          </Button>
          <Button
            type="link"
            icon={<CopyOutlined />}
            onClick={() => handleDuplicateQuestion(record)}
          >
            Nhân bản
          </Button>
          <Popconfirm
            title="Xóa câu hỏi này?"
            onConfirm={() => deleteQuestionMutation.mutate(record.question_id)}
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
              loading={deleteQuestionMutation.isPending}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const addQuestionMutation = useMutation({
    mutationFn: (payload: any) => {
      if (!selectedExercise) throw new Error("Không có bài nghe được chọn");
      return lessonsApi.createListeningQuestion(
        selectedExercise.exercise_id,
        payload
      );
    },
    onSuccess: () => {
      message.success("Thêm câu hỏi thành công");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
      setQuestionModalOpen(false);
      setEditingQuestion(null);
      questionForm.resetFields();
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || "Thêm câu hỏi thất bại");
    },
  });

  const updateQuestionMutation = useMutation({
    mutationFn: ({ questionId, data }: { questionId: number; data: any }) =>
      lessonsApi.updateListeningQuestion(questionId, data),
    onSuccess: () => {
      message.success("Cập nhật câu hỏi thành công");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
      setQuestionModalOpen(false);
      setEditingQuestion(null);
      questionForm.resetFields();
    },
    onError: (error: any) => {
      message.error(
        error?.response?.data?.message || "Cập nhật câu hỏi thất bại"
      );
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (questionId: number) =>
      lessonsApi.deleteListeningQuestion(questionId),
    onSuccess: () => {
      message.success("Đã xóa câu hỏi");
      queryClient.invalidateQueries({
        queryKey: ["lesson-listening", lessonId],
      });
    },
    onError: () => {
      message.error("Xóa câu hỏi thất bại");
    },
  });

  const handleAudioSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log(
        "📁 [handleAudioSelect] File selected:",
        file.name,
        `(${(file.size / 1024 / 1024).toFixed(2)} MB)`
      );
      
      if (!file.type.startsWith("audio/")) {
        console.error("❌ [handleAudioSelect] Not an audio file:", file.type);
        message.error("File phải là audio", 3);
        if (audioInputRef.current) {
          audioInputRef.current.value = "";
        }
        return;
      }
      
      // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
      const fileSizeMB = file.size / (1024 * 1024);
      const maxSizeMB = 10;
      
      console.log(
        `🔍 [handleAudioSelect] File size check: ${fileSizeMB.toFixed(
          2
        )} MB vs ${maxSizeMB} MB limit`
      );
      
      if (fileSizeMB > maxSizeMB) {
        const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
          2
        )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
        console.error("❌ [handleAudioSelect] File too large:", errorMsg);
        message.error(errorMsg, 5);
        if (audioInputRef.current) {
          audioInputRef.current.value = "";
        }
        return;
      }
      
      console.log("✅ [handleAudioSelect] File size OK, proceeding...");
      
      setAudioFile(file);
      setAudioUploaded(false);
      // Reset URL khi chọn file mới
      form.setFieldsValue({ audio_url: "" });
      message.success("Đã chọn file audio", 2);
    }
    // Reset input để có thể chọn lại file cùng tên
    if (audioInputRef.current) {
      audioInputRef.current.value = "";
    }
  };

  const handleUploadAudio = () => {
    if (!audioFile) {
      console.warn("⚠️ [handleUploadAudio] No file selected");
      message.warning("Chưa có file audio để upload", 3);
      return;
    }
    
    console.log("📤 [handleUploadAudio] Starting upload for:", audioFile.name);
    
    // Kiểm tra kích thước file (Cloudinary free plan giới hạn 10MB)
    const fileSizeMB = audioFile.size / (1024 * 1024);
    const maxSizeMB = 10;
    
    if (fileSizeMB > maxSizeMB) {
      const errorMsg = `File quá lớn (${fileSizeMB.toFixed(
        2
      )} MB). Cloudinary free plan chỉ hỗ trợ file tối đa ${maxSizeMB} MB. Vui lòng chọn file nhỏ hơn hoặc nén file trước khi upload.`;
      console.error("❌ [handleUploadAudio] File too large:", errorMsg);
      message.error(errorMsg, 5);
      return;
    }
    
    uploadAudioMutation.mutate(audioFile);
  };

  const handleRemoveAudio = () => {
    setAudioFile(null);
    setAudioUploaded(false);
    form.setFieldsValue({ audio_url: "" });
    if (audioInputRef.current) {
      audioInputRef.current.value = "";
    }
  };

  const onSubmit = (values: any) => {
    console.log("🔵 [onSubmit] Called with values:", values);
    console.log("🔵 [onSubmit] audioFile:", audioFile);
    console.log("🔵 [onSubmit] audioUploaded:", audioUploaded);
    console.log("🔵 [onSubmit] editing:", editing);
    
    // Nếu đang tạo mới và có file được chọn nhưng chưa upload
    if (!editing && audioFile && !audioUploaded) {
      console.warn("⚠️ [onSubmit] File selected but not uploaded yet");
      message.warning("Vui lòng upload file audio trước khi lưu", 3);
      return;
    }
    
    // Kiểm tra audio_url có giá trị không
    if (!values.audio_url) {
      console.warn("⚠️ [onSubmit] audio_url is empty");
      message.warning("Vui lòng upload file audio hoặc nhập Audio URL", 3);
      return;
    }
    
    console.log("✅ [onSubmit] All validations passed, submitting...");
    if (editing) {
      updateMutation.mutate({ exerciseId: editing.exercise_id, data: values });
    } else {
      createMutation.mutate(values);
    }
  };

  return (
    <Card
      title={
        <div className="flex justify-between items-center">
          <span>Nghe</span>
          <Button type="primary" onClick={openCreate}>
            Thêm bài nghe
          </Button>
        </div>
      }
    >
      <Table
        loading={isLoading}
        rowKey={(r: any) => r.exercise_id}
        dataSource={(data as any) || []}
        columns={[
          { title: "Tiêu đề", dataIndex: "title" },
          {
            title: "Audio",
            render: (record: any) =>
              record.audio_url ? (
                <Space>
                  <Button
                    type="link"
                    size="small"
                    onClick={() => {
                      setViewUrl(record.audio_url);
                      setViewModalOpen(true);
                    }}
                  >
                    Nghe
                  </Button>
                </Space>
              ) : (
                "-"
            ),
          },
          { title: "Transcript", dataIndex: "transcript", ellipsis: true },
          {
            title: "Câu hỏi",
            render: (record: any) => (
              <Space direction="vertical" size={4}>
                <span>{record?.listening_questions?.length || 0} câu hỏi</span>
                <Button
                  size="small"
                  onClick={() => openQuestionManager(record)}
                >
                  Quản lý câu hỏi
                </Button>
              </Space>
            ),
            width: 200,
          },
          {
            title: "Hành động",
            render: (record: any) => (
              <Space>
                <Button type="link" onClick={() => openEdit(record)}>
                  Sửa
                </Button>
                <Popconfirm
                  title="Xóa bài nghe này?"
                  onConfirm={() => deleteMutation.mutate(record.exercise_id)}
                >
                  <Button type="link" danger>
                    Xóa
                  </Button>
                </Popconfirm>
              </Space>
            ),
            width: 150,
          },
        ]}
        pagination={false}
      />

      <Modal
        title={editing ? "Cập nhật bài nghe" : "Thêm bài nghe"}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
          setAudioFile(null);
          setAudioUploaded(false);
        }}
        onOk={() => form.submit()}
        okText={editing ? "Cập nhật" : "Thêm mới"}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item name="title" label="Tiêu đề">
            <Input />
          </Form.Item>
          
          <Form.Item label="Audio URL" required>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="file"
                  accept="audio/*"
                  ref={audioInputRef}
                  onChange={handleAudioSelect}
                  style={{ display: "none" }}
                />
                <Button onClick={() => audioInputRef.current?.click()}>
                  Chọn file
                </Button>
                <Button
                  type="primary"
                  onClick={handleUploadAudio}
                  disabled={!audioFile || uploadAudioMutation.isPending}
                  loading={uploadAudioMutation.isPending}
                >
                  Upload
                </Button>
                {audioFile && (
                  <Button danger onClick={handleRemoveAudio}>
                    Xóa file
                  </Button>
                )}
              </div>
              
              {audioFile && (
                <div className="text-sm text-gray-600">
                  File đã chọn: {audioFile.name} (
                  {(audioFile.size / 1024 / 1024).toFixed(2)} MB)
                  {audioUploaded && (
                    <span className="text-green-600 ml-2">✓ Đã upload</span>
                  )}
                </div>
              )}
              
              {form.getFieldValue("audio_url") && (
                <Form.Item name="audio_url" noStyle>
                  <Input.TextArea
                    rows={2}
                    readOnly
                    placeholder="URL sẽ hiển thị sau khi upload thành công"
                  />
                </Form.Item>
              )}
              
              <Form.Item name="audio_url" hidden>
                <Input />
              </Form.Item>
            </div>
          </Form.Item>
          
          <Form.Item name="transcript" label="Transcript">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Nghe audio"
        open={viewModalOpen}
        onCancel={() => {
          setViewModalOpen(false);
          setViewUrl("");
        }}
        footer={[
          <Button
            key="download"
            onClick={() => {
              window.open(viewUrl, "_blank");
            }}
          >
            Tải xuống
          </Button>,
          <Button
            key="close"
            onClick={() => {
              setViewModalOpen(false);
              setViewUrl("");
            }}
          >
            Đóng
          </Button>,
        ]}
        width={600}
      >
        {viewUrl && (
          <audio controls style={{ width: "100%" }} key={viewUrl}>
            <source src={viewUrl} />
            Trình duyệt của bạn không hỗ trợ phát audio.
          </audio>
        )}
      </Modal>

      <Drawer
        width={880}
        destroyOnClose
        open={questionDrawerOpen}
        onClose={() => {
          setQuestionDrawerOpen(false);
          setSelectedExercise(null);
          setEditingQuestion(null);
          setQuestionModalOpen(false);
          questionForm.resetFields();
        }}
        title={
          <Space direction="vertical" size={0}>
            <Typography.Title level={4} style={{ margin: 0 }}>
              Quản lý câu hỏi
            </Typography.Title>
            {selectedExercise && (
              <Typography.Text type="secondary">
                {selectedExercise.title || "Chưa đặt tiêu đề"} ·{" "}
                {selectedExercise.listening_questions?.length || 0} câu hỏi
              </Typography.Text>
            )}
          </Space>
        }
        extra={
          <Button
            type="primary"
            onClick={handleCreateQuestion}
            disabled={!selectedExercise}
          >
            Thêm câu hỏi
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Select
            value={questionTypeFilter}
            style={{ minWidth: 180 }}
            onChange={(value) => setQuestionTypeFilter(value)}
            options={[
              { value: "all", label: "Tất cả loại câu hỏi" },
              ...QUESTION_TYPE_OPTIONS,
            ]}
          />
          <Input.Search
            allowClear
            placeholder="Tìm kiếm nội dung câu hỏi"
            style={{ flex: 1, minWidth: 220 }}
            value={questionSearch}
            onChange={(e) => setQuestionSearch(e.target.value)}
          />
          <Select
            value={questionSort}
            style={{ minWidth: 180 }}
            onChange={(value) => setQuestionSort(value)}
            options={[
              { value: "asc", label: "Thứ tự tăng dần" },
              { value: "desc", label: "Thứ tự giảm dần" },
            ]}
          />
          {selectedExercise?.audio_url && (
            <Button
              type="default"
              icon={<SoundOutlined />}
              onClick={() => window.open(selectedExercise.audio_url, "_blank")}
            >
              Nghe audio
            </Button>
          )}
        </div>
        <Table
          dataSource={filteredQuestions}
          rowKey={(record: any) => record.question_id}
          columns={questionColumns}
          pagination={false}
          size="small"
          sticky
          scroll={{ x: "max-content" }}
          locale={{
            emptyText: questionSearch
              ? "Không tìm thấy câu hỏi khớp với từ khoá."
              : "Chưa có câu hỏi nào",
          }}
        />
      </Drawer>

      <Modal
        title={editingQuestion ? "Cập nhật câu hỏi" : "Thêm câu hỏi"}
        open={questionModalOpen}
        destroyOnClose
        onCancel={() => {
          setQuestionModalOpen(false);
          setEditingQuestion(null);
          questionForm.resetFields();
        }}
        onOk={() => questionForm.submit()}
        okText={editingQuestion ? "Cập nhật" : "Thêm mới"}
        centered
        style={{ top: 40 }}
        bodyStyle={{ maxHeight: "70vh", overflowY: "auto", paddingRight: 16 }}
      >
        <Form
          form={questionForm}
          layout="vertical"
          onFinish={handleSubmitQuestion}
        >
          <Typography.Title level={5}>Thông tin chung</Typography.Title>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Form.Item
              name="question_type"
              label="Loại câu hỏi"
              rules={[{ required: true }]}
            >
              <Select
                options={QUESTION_TYPE_OPTIONS}
                onChange={(value) => {
                  const resetValues: any = {
                    optionA: "",
                    optionB: "",
                    optionC: "",
                    optionD: "",
                    fb_options: "",
                  };

                  if (value === "multiple_choice") {
                    resetValues.correct_answer = [];
                  } else if (value === "true_false") {
                    resetValues.correct_answer = "True";
                  } else if (value === "fill_blank") {
                    resetValues.correct_answer = "";
                  }

                  questionForm.setFieldsValue(resetValues);
                }}
              />
            </Form.Item>
            <Form.Item name="order_index" label="Thứ tự hiển thị">
              <Input type="number" min={0} />
            </Form.Item>
          </div>
          <Form.Item
            name="question"
            label="Nội dung câu hỏi"
            rules={[{ required: true }]}
          >
            <Input.TextArea
              rows={3}
              placeholder="Nhập câu hỏi dành cho học viên"
            />
          </Form.Item>

          <Divider />
          <Typography.Title level={5}>Cấu hình đáp án</Typography.Title>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) =>
              prev.question_type !== curr.question_type
            }
          >
            {({ getFieldValue }) => {
              const questionType =
                getFieldValue("question_type") || "multiple_choice";

              if (questionType === "multiple_choice") {
                return (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Form.Item
                        name="optionA"
                        label="Đáp án A"
                        rules={[{ required: true }]}
                      >
                        <Input placeholder="Ví dụ: James Watson" />
                      </Form.Item>
                      <Form.Item
                        name="optionB"
                        label="Đáp án B"
                        rules={[{ required: true }]}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name="optionC"
                        label="Đáp án C"
                        rules={[{ required: true }]}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name="optionD"
                        label="Đáp án D"
                        rules={[{ required: true }]}
                      >
                        <Input />
                      </Form.Item>
                    </div>
                    <Form.Item
                      name="correct_answer"
                      label="Đáp án đúng"
                      rules={[
                        {
                          required: true,
                          message: "Chọn ít nhất 1 đáp án đúng",
                        },
                      ]}
                    >
                      <Select
                        mode="multiple"
                        options={LETTER_OPTIONS}
                        placeholder="Chọn đáp án đúng"
                      />
                    </Form.Item>
                  </>
                );
              }

              if (questionType === "true_false") {
                return (
                  <Form.Item
                    name="correct_answer"
                    label="Đáp án đúng"
                    rules={[{ required: true }]}
                  >
                    <Select
                      options={[
                        { value: "True", label: "Đúng" },
                        { value: "False", label: "Sai" },
                      ]}
                    />
                  </Form.Item>
                );
              }

              return (
                <>
                  <Form.Item name="fb_options" label="Gợi ý (tuỳ chọn)">
                    <Input placeholder="Ví dụ: Anna, Tom, London, Paris" />
                  </Form.Item>
                  <Form.Item
                    name="correct_answer"
                    label="Đáp án đúng"
                    rules={[
                      { required: true, message: "Nhập ít nhất một đáp án" },
                    ]}
                  >
                    <Input.TextArea
                      rows={3}
                      placeholder="Mỗi đáp án trên một dòng · Ví dụ: Anna ↵ London"
                    />
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>

          <Divider />
          <Typography.Title level={5}>Xem trước</Typography.Title>
          <Card size="small" className="mb-3" bodyStyle={{ padding: 12 }}>
            <Typography.Text strong>
              {watchedQuestion || "Nội dung câu hỏi sẽ hiển thị tại đây."}
            </Typography.Text>
            <div className="mt-2">
              <Space direction="vertical" size={4}>
                {previewAnswers.length > 0 ? (
                  previewAnswers.map((ans) => (
                    <Tag
                      key={`${ans.label}-${ans.text}`}
                      color={ans.correct ? "green" : "default"}
                    >
                      {ans.label}: {ans.text}
                    </Tag>
                  ))
                ) : (
                  <Typography.Text type="secondary">
                    Chưa có đáp án hiển thị.
                  </Typography.Text>
                )}
              </Space>
            </div>
          </Card>
        </Form>
      </Modal>
    </Card>
  );
};
