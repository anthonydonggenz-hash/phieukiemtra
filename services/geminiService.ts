import { GoogleGenAI } from "@google/genai";

const getAiClient = () => {
    if (!process.env.API_KEY) {
        console.warn("API_KEY not set");
        return null;
    }
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const checkEssayWithAI = async (essay: string): Promise<string> => {
    const ai = getAiClient();
    if (!ai) return "Hệ thống chưa cấu hình API Key. Vui lòng kiểm tra cài đặt.";
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Bạn là trợ lý giáo viên văn học chấm bài cho học sinh lớp 10.
            Đề bài: "Trách nhiệm của thế hệ trẻ trong việc giữ gìn truyền thống dân tộc và sống có lí tưởng".
            Bài làm của học sinh: "${essay}"
            
            Yêu cầu chấm:
            1. Nhận xét xem bài viết có nhắc đến 3 từ khóa quan trọng: "truyền thống", "trách nhiệm", "lí tưởng" hay không.
            2. Đánh giá ngắn gọn về diễn đạt (mạch lạc hay rời rạc).
            3. Đưa ra một lời khuyên ngắn để cải thiện.
            Trả lời ngắn gọn dưới 100 từ, giọng điệu khích lệ, thân thiện.`,
        });
        return response.text || "AI không trả về kết quả.";
    } catch (error) {
        console.error("AI Error:", error);
        return "Đã xảy ra lỗi khi kết nối với AI. Vui lòng thử lại sau.";
    }
};

export const getHintForQuestion = async (questionContext: string): Promise<string> => {
    const ai = getAiClient();
    if (!ai) return "Chưa cấu hình API Key.";

    try {
         const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Bạn là giáo viên văn học. Hãy đưa ra 3 đầu dòng gợi ý ngắn gọn (gợi mở ý tưởng, không chép bài mẫu) để học sinh lớp 10 có thể trả lời câu hỏi sau: "${questionContext}". Giọng điệu gợi mở, súc tích.`,
        });
        return response.text || "Không tìm thấy gợi ý phù hợp.";
    } catch (error) {
        return "Không thể tải gợi ý lúc này.";
    }
}

export const generateTeacherReview = async (name: string, className: string, score: number, maxScore: number, essay: string): Promise<string> => {
    const ai = getAiClient();
    if (!ai) return "Chưa cấu hình API Key.";

    try {
        const response = await ai.models.generateContent({
           model: 'gemini-3-flash-preview',
           contents: `Hãy viết một lời phê của giáo viên chủ nhiệm vào phiếu học tập.
           Học sinh: ${name || "Em"} (Lớp ${className || "10"})
           Kết quả trắc nghiệm: ${score}/${maxScore}.
           Bài viết tự luận: "${essay.substring(0, 150)}..."
           
           Yêu cầu:
           - Tối đa 3 câu.
           - Nếu điểm cao: Khen ngợi cụ thể.
           - Nếu điểm thấp: Động viên nhẹ nhàng.
           - Nhắc nhở về ý thức học tập dựa trên bài làm.`,
       });
       return response.text || "Chưa tạo được nhận xét.";
   } catch (error) {
       return "Lỗi kết nối AI khi tạo nhận xét.";
   }
}