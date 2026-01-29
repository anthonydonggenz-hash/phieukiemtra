export type QuestionType = 'radio' | 'checkbox' | 'dragGroup' | 'dragTable' | 'essay';

export interface QuestionState {
  id: string;
  value?: string | string[]; // For radio, checkbox, essay
  dragMap?: Record<string, string[]>; // For group drag: { zoneId: [itemIds] }
  dragCells?: Record<string, string>; // For table drag: { cellId: content }
  done: boolean;
  feedback?: {
    type: 'success' | 'error' | 'info';
    message: string;
  };
}

export interface AppState {
  studentName: string;
  studentClass: string;
  questions: Record<string, QuestionState>;
  teacherNote: string;
}

export interface DragItem {
  id: string;
  content: string;
}

export const INITIAL_STATE: AppState = {
  studentName: '',
  studentClass: '',
  questions: {
    a1: { id: 'a1', done: false },
    a2: { id: 'a2', done: false, dragMap: { history: [], culture: [] } },
    a3: { id: 'a3', done: false },
    b1: { id: 'b1', done: false },
    b2: { id: 'b2', done: false, value: [] },
    c1: { id: 'c1', done: false, dragCells: {} },
    c2: { id: 'c2', done: false, value: '' },
  },
  teacherNote: '',
};

export const QUIZ_CONTENT = {
  a1: {
    question: "A1. Nguyễn Trãi là ai?",
    options: [
      { id: "A", text: "Một nhân vật chỉ hoạt động trong lĩnh vực quân sự." },
      { id: "B", text: "Nhà thơ, nhà chính trị, nhà tư tưởng lớn." },
      { id: "C", text: "Một học giả chỉ nghiên cứu thiên văn." }
    ],
    correct: "B",
    explain: {
      ok: "Đúng. Nguyễn Trãi là nhà thơ – nhà chính trị – nhà tư tưởng lớn.",
      bad: "Chưa đúng. Gợi ý: Nguyễn Trãi hoạt động đa lĩnh vực."
    }
  },
  a2: {
    question: "A2. Kéo – thả: Ghép vai trò/đóng góp của Nguyễn Trãi vào đúng nhóm",
    items: [
      { id: "Khai quốc công thần", content: "Khai quốc công thần" },
      { id: "Danh nhân văn hóa thế giới", content: "Danh nhân văn hóa thế giới" },
      { id: "Tác giả Bình Ngô đại cáo", content: "Tác giả Bình Ngô đại cáo" },
      { id: "Nhà thơ lớn của dân tộc", content: "Nhà thơ lớn của dân tộc" }
    ],
    zones: [
      { id: "history", label: "Lịch sử – Chính trị", hint: "Dựng nước, giữ nước" },
      { id: "culture", label: "Văn học – Văn hóa", hint: "Tư tưởng, văn chương" }
    ],
    correctMap: {
      history: ["Khai quốc công thần", "Tác giả Bình Ngô đại cáo"],
      culture: ["Danh nhân văn hóa thế giới", "Nhà thơ lớn của dân tộc"]
    }
  },
  a3: {
    question: "A3. Sông Bạch Đằng gắn với sự kiện lịch sử nào?",
    timeline: [
      { year: "938", event: "Ngô Quyền đánh tan quân Nam Hán." },
      { year: "981", event: "Lê Hoàn chống Tống." },
      { year: "1288", event: "Trần Hưng Đạo đại phá quân Nguyên – Mông." }
    ],
    options: [
      { id: "A", text: "Lễ hội dân gian thuần túy." },
      { id: "B", text: "Các chiến thắng chống ngoại xâm, bảo vệ độc lập dân tộc." },
      { id: "C", text: "Hoạt động giao thương quốc tế là chính." }
    ],
    correct: "B",
    explain: {
      ok: "Đúng. Bạch Đằng gắn với các chiến thắng chống ngoại xâm.",
      bad: "Chưa đúng. Hãy xem lại timeline bên trên."
    }
  },
  b1: {
    question: "B1. Theo em, “Ngôn chí” nghĩa là gì?",
    options: [
      { id: "A", text: "Nói chuyện vui để giải trí." },
      { id: "B", text: "Thơ bộc lộ chí hướng, lý tưởng sống của tác giả." },
      { id: "C", text: "Ghi chép sự kiện theo dạng biên niên." }
    ],
    correct: "B",
    explain: {
      ok: "Đúng. “Ngôn chí” là thơ bộc lộ chí hướng, lí tưởng sống.",
      bad: "Chưa đúng. “Chí” là lí tưởng/hoài bão; “ngôn” là bày tỏ."
    }
  },
  b2: {
    question: "B2. Chí hướng sống của Nguyễn Trãi được thể hiện như thế nào?",
    options: [
      { id: "1", text: "Sống thanh cao, hòa hợp với thiên nhiên." },
      { id: "2", text: "Quan tâm vận mệnh đất nước, nhân dân." },
      { id: "3", text: "Chạy theo danh lợi, coi trọng hưởng thụ." }
    ],
    correct: ["1", "2"],
    forbid: ["3"]
  },
  c1: {
    question: "C1. So sánh – khái quát (kéo thả từ khóa vào đúng ô)",
    items: [
      "Cảm hứng lịch sử – dân tộc",
      "Niềm tự hào truyền thống",
      "Chí hướng sống – nhân cách",
      "Lí tưởng sống thanh cao"
    ],
    rows: [
      { id: "inspire", label: "Cảm hứng chủ đạo" },
      { id: "value", label: "Giá trị tư tưởng" }
    ],
    cols: [
      { id: "bd", label: "Bạch Đằng hải khẩu" },
      { id: "nc", label: "Ngôn chí (bài 3)" }
    ],
    correctCells: {
      "bd-inspire": "Cảm hứng lịch sử – dân tộc",
      "nc-inspire": "Chí hướng sống – nhân cách",
      "bd-value": "Niềm tự hào truyền thống",
      "nc-value": "Lí tưởng sống thanh cao"
    }
  },
  c2: {
    question: "C2. Viết đoạn văn (khoảng 150 chữ): Trách nhiệm của thế hệ trẻ trong việc giữ gìn truyền thống dân tộc và sống có lí tưởng.",
    minWords: 130,
    maxWords: 170
  }
};