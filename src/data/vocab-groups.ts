export interface VocabGroupEntry {
  id: string;
  term: string;
  ipa: string;
  pos: string;
  meaning: string;
  collocations: string;
}

export interface VocabGroup {
  id: string;
  title: string;
  description: string;
  items: VocabGroupEntry[];
}

export const VOCAB_GROUPS: VocabGroup[] = [
  {
    id: "yeu-cau-doi-hoi",
    title: "Yêu cầu, đòi hỏi",
    description: "Phân biệt mức độ lịch sự, bắt buộc và ngữ cảnh công sở khi đề nghị hoặc hỏi thông tin.",
    items: [
      { id: "req-request", term: "Request", ipa: "/rɪˈkwest/", pos: "v, n", meaning: "Yêu cầu, đề nghị một cách lịch sự, trang trọng", collocations: "request further proof, submit a request" },
      { id: "req-require", term: "Require", ipa: "/rɪˈkwaɪər/", pos: "v", meaning: "Đòi hỏi, yêu cầu mang tính bắt buộc theo quy định, điều kiện", collocations: "require sb to do sth, be required for" },
      { id: "req-inquire", term: "Inquire", ipa: "/ɪnˈkwaɪər/", pos: "v", meaning: "Hỏi thăm, tìm hiểu thông tin (trang trọng hơn ask)", collocations: "inquire about sth, make an inquiry" },
      { id: "req-ask-for", term: "Ask for", ipa: "/ɑːsk fɔːr/", pos: "phr.v", meaning: "Xin, yêu cầu cái gì đó trong giao tiếp thông thường", collocations: "ask for more supplies, ask for permission" },
    ],
  },
  {
    id: "nop-tai-lieu",
    title: "Nộp tài liệu",
    description: "Các động từ chỉ việc giao nộp báo cáo, hồ sơ, đơn từ hoặc lưu trữ chứng từ.",
    items: [
      { id: "sub-hand-in", term: "Hand in", ipa: "/hænd ɪn/", pos: "phr.v", meaning: "Nộp trực tiếp (bài tập, đơn từ, báo cáo)", collocations: "hand in a report, hand in resignation" },
      { id: "sub-turn-in", term: "Turn in", ipa: "/tɜːrn ɪn/", pos: "phr.v", meaning: "Nộp, giao nộp (tương đương hand in, dùng trong công sở)", collocations: "turn in an assignment, turn in forms" },
      { id: "sub-submit", term: "Submit", ipa: "/səbˈmɪt/", pos: "v", meaning: "Đệ trình, nộp chính thức (hồ sơ, đề xuất, đơn đăng ký)", collocations: "submit a proposal, submit an application" },
      { id: "sub-file", term: "File", ipa: "/faɪl/", pos: "v, n", meaning: "Nộp đơn/hồ sơ chính thức; sắp xếp, lưu trữ giấy tờ", collocations: "file a complaint, file invoices/documents" },
    ],
  },
  {
    id: "tang-cuong-cai-thien",
    title: "Tăng cường, cải thiện",
    description: "Nhóm động từ diễn tả nâng cao chất lượng, hiệu suất, doanh số hoặc thăng tiến.",
    items: [
      { id: "imp-enhance", term: "Enhance", ipa: "/ɪnˈhæns/", pos: "v", meaning: "Nâng cao, làm tăng thêm (chất lượng, giá trị, uy tín)", collocations: "enhance efficiency, enhance reputation" },
      { id: "imp-improve", term: "Improve", ipa: "/ɪmˈpruːv/", pos: "v", meaning: "Cải thiện, cải tiến (làm cho tốt hơn trước)", collocations: "improve performance, improve efficiency" },
      { id: "imp-promote", term: "Promote", ipa: "/prəˈmoʊt/", pos: "v", meaning: "Thúc đẩy, xúc tiến (bán hàng, phát triển); thăng chức", collocations: "promote quality, promote a product" },
      { id: "imp-enrich", term: "Enrich", ipa: "/ɪnˈrɪtʃ/", pos: "v", meaning: "Làm giàu thêm, làm phong phú thêm (kiến thức, trải nghiệm)", collocations: "enrich experience, enrich knowledge" },
      { id: "imp-advance", term: "Advance", ipa: "/ədˈvæns/", pos: "v, n", meaning: "Thúc đẩy, tiến bộ, phát triển vượt bậc", collocations: "advance a career, technological advances" },
      { id: "imp-boost", term: "Boost", ipa: "/buːst/", pos: "v, n", meaning: "Đẩy mạnh, làm tăng vọt (doanh số, tinh thần, năng suất)", collocations: "boost sales, boost motivation/production" },
    ],
  },
  {
    id: "lich-trinh-ke-hoach",
    title: "Lịch trình, kế hoạch",
    description: "Phân biệt lịch trình chuyến đi, chương trình họp, thời gian biểu và kế hoạch tổng thể.",
    items: [
      { id: "sch-itinerary", term: "Itinerary", ipa: "/aɪˈtɪnəreri/", pos: "n", meaning: "Lịch trình chuyến đi (chi tiết giờ bay, điểm đến, khách sạn)", collocations: "travel itinerary, detailed itinerary" },
      { id: "sch-schedule", term: "Schedule", ipa: "/ˈskedʒuːl/", pos: "n, v", meaning: "Lịch trình, thời gian biểu làm việc/sự kiện; lên lịch", collocations: "on/behind schedule, scheduling conflict" },
      { id: "sch-plan", term: "Plan", ipa: "/plæn/", pos: "n, v", meaning: "Kế hoạch tổng thể, phương án hành động", collocations: "contingency plan, devise/execute a plan" },
      { id: "sch-agenda", term: "Agenda", ipa: "/əˈdʒendə/", pos: "n", meaning: "Chương trình nghị sự (danh sách vấn đề cần bàn trong cuộc họp)", collocations: "on the agenda, meeting agenda" },
      { id: "sch-timetable", term: "Timetable", ipa: "/ˈtaɪmteɪbl/", pos: "n", meaning: "Thời gian biểu, bảng giờ giấc (tàu xe, lớp học, tiến độ dự án)", collocations: "prepare a timetable, strict timetable" },
      { id: "sch-calendar", term: "Calendar", ipa: "/ˈkælɪndər/", pos: "n", meaning: "Lịch (theo ngày/tháng/năm), sổ lịch ghi chú công việc", collocations: "mark on the calendar, daily calendar" },
    ],
  },
  {
    id: "nhom-doi-ngu",
    title: "Nhóm, đội ngũ",
    description: "Phân biệt nhóm kỹ thuật, đội dự án, ban quản trị và hội đồng chuyên gia.",
    items: [
      { id: "grp-crew", term: "Crew", ipa: "/kruː/", pos: "n", meaning: "Đội ngũ kỹ thuật/vận hành (phi hành đoàn, đội thi công)", collocations: "flight crew, construction/film crew" },
      { id: "grp-team", term: "Team", ipa: "/tiːm/", pos: "n", meaning: "Đội, nhóm làm việc cùng nhau hướng tới mục tiêu chung", collocations: "project team, team building, lead a team" },
      { id: "grp-group", term: "Group", ipa: "/ɡruːp/", pos: "n", meaning: "Nhóm người hoặc tập hợp sự vật nói chung", collocations: "a group of people, focus group" },
      { id: "grp-board", term: "Board", ipa: "/bɔːrd/", pos: "n", meaning: "Ban quản trị, hội đồng quản trị, ủy ban điều hành", collocations: "board of directors, president of the board" },
      { id: "grp-panel", term: "Panel", ipa: "/ˈpænl/", pos: "n", meaning: "Ban hội thẩm, nhóm chuyên gia tư vấn/thảo luận/chấm thi", collocations: "panel of experts, panel discussion" },
    ],
  },
  {
    id: "thuc-hien-thi-hanh",
    title: "Thực hiện, thi hành",
    description: "Các động từ triển khai kế hoạch, tiến hành khảo sát, áp dụng chính sách mới.",
    items: [
      { id: "exe-perform", term: "Perform", ipa: "/pərˈfɔːrm/", pos: "v", meaning: "Thực hiện (nhiệm vụ, chức năng), biểu diễn", collocations: "perform a task, perform a duty/surgery" },
      { id: "exe-carry-out", term: "Carry out", ipa: "/ˈkæri aʊt/", pos: "phr.v", meaning: "Tiến hành, thực hiện (kế hoạch, nghiên cứu, điều tra)", collocations: "carry out research, carry out an investigation" },
      { id: "exe-conduct", term: "Conduct", ipa: "/kənˈdʌkt/", pos: "v", meaning: "Tiến hành, tổ chức, điều khiển (khảo sát, phỏng vấn, thanh tra)", collocations: "conduct a survey, conduct an inspection" },
      { id: "exe-implement", term: "Implement", ipa: "/ˈɪmplɪment/", pos: "v", meaning: "Triển khai, áp dụng vào thực tế (chính sách, kế hoạch, hệ thống)", collocations: "implement a plan, implement changes/policy" },
      { id: "exe-adopt", term: "Adopt", ipa: "/əˈdɒpt/", pos: "v", meaning: "Áp dụng, thông qua (phương pháp, chiến lược, quy tắc mới)", collocations: "adopt a new strategy, adopt a policy" },
    ],
  },
  {
    id: "kiem-tra-giam-sat",
    title: "Kiểm tra, giám sát, quản lý",
    description: "Phân biệt thanh tra kỹ thuật, rà soát tài liệu, giám sát tiến độ và điều tra sự cố.",
    items: [
      { id: "mon-inspect", term: "Inspect", ipa: "/ɪnˈspekt/", pos: "v", meaning: "Thanh tra, kiểm tra kỹ lưỡng (máy móc, chất lượng, an toàn)", collocations: "inspect equipment, routine inspection" },
      { id: "mon-examine", term: "Examine", ipa: "/ɪɡˈzæmɪn/", pos: "v", meaning: "Xem xét, kiểm tra chi tiết, khám nghiệm", collocations: "examine closely, examine a document" },
      { id: "mon-supervise", term: "Supervise", ipa: "/ˈsuːpərvaɪz/", pos: "v", meaning: "Giám sát, quản lý trực tiếp nhân viên làm việc", collocations: "supervise staff, under supervision" },
      { id: "mon-manage", term: "Manage", ipa: "/ˈmænɪdʒ/", pos: "v", meaning: "Quản lý, điều hành (con người, dự án, ngân sách)", collocations: "manage a team, manage a project" },
      { id: "mon-investigate", term: "Investigate", ipa: "/ɪnˈvestɪɡeɪt/", pos: "v", meaning: "Điều tra, nghiên cứu làm rõ nguyên nhân (khiếu nại, sự cố)", collocations: "investigate a complaint, launch an investigation" },
      { id: "mon-direct", term: "Direct", ipa: "/dəˈrekt/", pos: "v", meaning: "Chỉ đạo, điều hướng, quản lý hoạt động", collocations: "direct operations, direct traffic" },
      { id: "mon-oversee", term: "Oversee", ipa: "/ˌoʊvərˈsiː/", pos: "v", meaning: "Giám sát, trông nom tổng quát (dự án, hoạt động)", collocations: "oversee a project, oversee daily operations" },
      { id: "mon-look-over", term: "Look over", ipa: "/lʊk ˈoʊvər/", pos: "phr.v", meaning: "Xem qua, kiểm tra nhanh (tài liệu, báo cáo)", collocations: "look over a contract, look over the figures" },
      { id: "mon-go-over", term: "Go over", ipa: "/ɡoʊ ˈoʊvər/", pos: "phr.v", meaning: "Xem xét kỹ lưỡng, rà soát lại từng chi tiết", collocations: "go over a report, go over the details" },
      { id: "mon-observe", term: "Observe", ipa: "/əbˈzɜːrv/", pos: "v", meaning: "Quan sát, theo dõi; tuân thủ (quy định)", collocations: "observe safety rules, observe behavior" },
      { id: "mon-monitor", term: "Monitor", ipa: "/ˈmɒnɪtər/", pos: "v", meaning: "Theo dõi, giám sát liên tục (tiến độ, hiệu suất, hệ thống)", collocations: "monitor progress, monitor performance" },
    ],
  },
  {
    id: "vuot-troi-noi-bat",
    title: "Vượt trội, nổi bật",
    description: "Các tính từ đánh giá chất lượng/thành tích xuất sắc (lưu ý nghĩa tài chính của outstanding).",
    items: [
      { id: "exc-exceptional", term: "Exceptional", ipa: "/ɪkˈsepʃənl/", pos: "adj", meaning: "Đặc biệt xuất sắc, hiếm có, vượt xa mức bình thường", collocations: "exceptional quality, exceptional talent" },
      { id: "exc-outstanding", term: "Outstanding", ipa: "/aʊtˈstændɪŋ/", pos: "adj", meaning: "Nổi bật, xuất sắc; hoặc còn tồn đọng/chưa thanh toán", collocations: "outstanding performance, outstanding balance" },
      { id: "exc-remarkable", term: "Remarkable", ipa: "/rɪˈmɑːrkəbl/", pos: "adj", meaning: "Đáng chú ý, phi thường, xuất sắc", collocations: "remarkable achievement, remarkable growth" },
      { id: "exc-extraordinary", term: "Extraordinary", ipa: "/ɪkˈstrɔːrdəneri/", pos: "adj", meaning: "Phi thường, lạ thường, vượt bậc", collocations: "extraordinary results, extraordinary effort" },
    ],
  },
  {
    id: "du-doan-bat-ngo",
    title: "Dự đoán, bất ngờ",
    description: "Từ vựng dự báo số liệu, lường trước rủi ro và các tình huống phát sinh ngoài dự kiến.",
    items: [
      { id: "pre-forecast", term: "Forecast", ipa: "/ˈfɔːrkæst/", pos: "v, n", meaning: "Dự báo (thời tiết, doanh thu, xu hướng dựa trên số liệu)", collocations: "weather forecast, sales forecast" },
      { id: "pre-foresee", term: "Foresee", ipa: "/fɔːrˈsiː/", pos: "v", meaning: "Thấy trước, lường trước được (thường dùng với khó khăn)", collocations: "foresee problems, unforeseen circumstances" },
      { id: "pre-expect", term: "Expect", ipa: "/ɪkˈspekt/", pos: "v", meaning: "Mong đợi, kỳ vọng, dự tính điều có khả năng cao xảy ra", collocations: "be expected to do sth, exceed expectations" },
      { id: "pre-anticipate", term: "Anticipate", ipa: "/ænˈtɪsɪpeɪt/", pos: "v", meaning: "Dự đoán trước và chuẩn bị sẵn sàng để ứng phó", collocations: "anticipate delays, anticipate customer needs" },
      { id: "pre-predict", term: "Predict", ipa: "/prɪˈdɪkt/", pos: "v", meaning: "Dự đoán, tiên đoán kết quả, sự kiện tương lai", collocations: "predict the outcome, accurately predict" },
      { id: "pre-unforeseen", term: "Unforeseen", ipa: "/ˌʌnfɔːrˈsiːn/", pos: "adj", meaning: "Bất ngờ, không lường trước được, ngoài dự kiến", collocations: "unforeseen delays, unforeseen expenses" },
    ],
  },
  {
    id: "hoan-thanh",
    title: "Hoàn thành",
    description: "Phân biệt điền biểu mẫu, chốt hợp đồng, đạt mục tiêu và đáp ứng nghĩa vụ đơn hàng.",
    items: [
      { id: "cmp-complete", term: "Complete", ipa: "/kəmˈpliːt/", pos: "v, adj", meaning: "Hoàn thành, điền đầy đủ (biểu mẫu, nhiệm vụ, khóa học)", collocations: "complete a form/task, complete an agreement" },
      { id: "cmp-finalize", term: "Finalize", ipa: "/ˈfaɪnəlaɪz/", pos: "v", meaning: "Hoàn thiện, chốt lại khâu cuối cùng (hợp đồng, lịch trình)", collocations: "finalize a contract, finalize the schedule" },
      { id: "cmp-finish", term: "Finish", ipa: "/ˈfɪnɪʃ/", pos: "v", meaning: "Kết thúc, làm xong (mang tính chung chung, thông dụng)", collocations: "finish work, finish on time" },
      { id: "cmp-accomplish", term: "Accomplish", ipa: "/əˈkɑːmplɪʃ/", pos: "v", meaning: "Đạt được, hoàn thành xuất sắc (mục tiêu, sứ mệnh khó khăn)", collocations: "accomplish a goal, accomplish a mission" },
      { id: "cmp-fulfill", term: "Fulfill", ipa: "/fʊlˈfɪl/", pos: "v", meaning: "Hoàn thành trọn vẹn, đáp ứng đầy đủ (nghĩa vụ, yêu cầu, đơn hàng)", collocations: "fulfill requirements, fulfill an order/obligation" },
    ],
  },
  {
    id: "xu-ly-giai-quyet",
    title: "Xử lý, giải quyết",
    description: "Nhóm động từ xử lý khiếu nại, sự cố, hồ sơ đơn hàng và hoàn tiền.",
    items: [
      { id: "hdl-deal-with", term: "Deal with", ipa: "/diːl wɪð/", pos: "phr.v", meaning: "Giải quyết, xử lý (vấn đề, tình huống, khách hàng)", collocations: "deal with a complaint, deal with customers" },
      { id: "hdl-take-care-of", term: "Take care of", ipa: "/teɪk ker əv/", pos: "phr.v", meaning: "Chăm sóc, giải quyết, lo liệu (công việc, vấn đề)", collocations: "take care of the details, take care of a problem" },
      { id: "hdl-address", term: "Address", ipa: "/əˈdres/", pos: "v, n", meaning: "Xử lý, giải quyết vấn đề; phát biểu; (n) địa chỉ", collocations: "address an issue, address concerns, mailing address" },
      { id: "hdl-resolve", term: "Resolve", ipa: "/rɪˈzɒlv/", pos: "v", meaning: "Giải quyết dứt điểm (mâu thuẫn, tranh chấp, sự cố)", collocations: "resolve a conflict, resolve an issue" },
      { id: "hdl-process", term: "Process", ipa: "/ˈprɑːses/", pos: "v, n", meaning: "Xử lý (hồ sơ, đơn hàng, dữ liệu); (n) quy trình", collocations: "process an order, process an application" },
    ],
  },
  {
    id: "tung-ra-tiet-lo-khai-truong",
    title: "Tung ra, công bố, tiết lộ",
    description: "Phân biệt ra mắt sản phẩm, phát hành thông cáo, tiết lộ thông tin và trưng bày.",
    items: [
      { id: "rel-launch", term: "Launch", ipa: "/lɔːntʃ/", pos: "v, n", meaning: "Ra mắt, tung ra (sản phẩm mới, chiến dịch), khai trương", collocations: "launch a product, launch a campaign" },
      { id: "rel-publish", term: "Publish", ipa: "/ˈpʌblɪʃ/", pos: "v", meaning: "Xuất bản, công bố (sách, báo, báo cáo, kết quả)", collocations: "publish a report, publish an article" },
      { id: "rel-release", term: "Release", ipa: "/rɪˈliːs/", pos: "v, n", meaning: "Phát hành, tung ra, công bố (thông cáo, phiên bản mới)", collocations: "press release, release a new version" },
      { id: "rel-expose", term: "Expose", ipa: "/ɪkˈspoʊz/", pos: "v", meaning: "Phơi bày, vạch trần, làm lộ ra (sự thật, sai phạm)", collocations: "expose the truth, be exposed to" },
      { id: "rel-issue", term: "Issue", ipa: "/ˈɪʃuː/", pos: "v, n", meaning: "Phát hành, cấp phát chính thức (thẻ, giấy phép, hoàn tiền); (n) vấn đề", collocations: "issue a refund, issue a permit, address the issue" },
      { id: "rel-disclose", term: "Disclose", ipa: "/dɪsˈkloʊz/", pos: "v", meaning: "Tiết lộ, công khai (thông tin bí mật, tài chính)", collocations: "disclose information, disclose financial details" },
      { id: "rel-reveal", term: "Reveal", ipa: "/rɪˈviːl/", pos: "v", meaning: "Tiết lộ, hé lộ (bí mật, kết quả khảo sát)", collocations: "reveal the results, reveal a secret" },
      { id: "rel-unveil", term: "Unveil", ipa: "/ˌʌnˈveɪl/", pos: "v", meaning: "Công bố, ra mắt lần đầu (thiết kế, kế hoạch)", collocations: "unveil a new design, unveil a plan" },
      { id: "rel-display", term: "Display", ipa: "/dɪˈspleɪ/", pos: "v, n", meaning: "Trưng bày, hiển thị (sản phẩm, thông tin)", collocations: "on display, display merchandise" },
    ],
  },
  {
    id: "chi-su-hu-hong",
    title: "Chỉ sự hư hỏng, trục trặc",
    description: "Nhóm từ khóa cực hay gặp trong bảo trì thiết bị, đổi trả RMA và thông báo ngừng hoạt động.",
    items: [
      { id: "brk-malfunction", term: "Malfunction", ipa: "/ˌmælˈfʌŋkʃn/", pos: "v, n", meaning: "Trục trặc, vận hành sai, lỗi kỹ thuật của máy móc/hệ thống", collocations: "equipment malfunction, malfunction due to power surge" },
      { id: "brk-out-of-order", term: "Out of order", ipa: "/aʊt əv ˈɔːrdər/", pos: "phr", meaning: "Bị hỏng, không hoạt động được (thang máy, máy móc, thiết bị)", collocations: "elevator is out of order, temporarily out of order" },
      { id: "brk-out-of-service", term: "Out of service", ipa: "/aʊt əv ˈsɜːrvɪs/", pos: "phr", meaning: "Ngừng phục vụ, tạm ngừng hoạt động để bảo trì hoặc sửa chữa", collocations: "out of service for maintenance, put out of service" },
      { id: "brk-not-working", term: "Not working properly", ipa: "/nɒt ˈwɜːrkɪŋ ˈprɒpərli/", pos: "phr", meaning: "Hoạt động không bình thường, chạy chập chờn không đúng chuẩn", collocations: "air conditioner is not working properly" },
      { id: "brk-broken", term: "Broken", ipa: "/ˈbroʊkən/", pos: "adj", meaning: "Bị vỡ, gãy hoặc hỏng vật lý không dùng được", collocations: "broken screen, broken upon arrival" },
      { id: "brk-defective", term: "Defective", ipa: "/dɪˈfektɪv/", pos: "adj", meaning: "Bị lỗi sản xuất, có khuyết tật (dùng nhiều trong bảo hành/RMA)", collocations: "defective item, replace a defective product" },
    ],
  },
  {
    id: "tu-vung-quan-trong-khac",
    title: "Từ vựng quan trọng khác hay gặp",
    description: "Các từ khóa tần suất cao trong email công việc, hợp đồng, thông báo và hướng dẫn quy trình.",
    items: [
      { id: "oth-specify", term: "Specify", ipa: "/ˈspesɪfaɪ/", pos: "v", meaning: "Chỉ rõ, nêu cụ thể, quy định rõ ràng", collocations: "specify the reason, unless otherwise specified" },
      { id: "oth-verify", term: "Verify", ipa: "/ˈverɪfaɪ/", pos: "v", meaning: "Xác nhận, kiểm chứng, đối chiếu tính chính xác", collocations: "verify identity, verify account details" },
      { id: "oth-prompt", term: "Prompt", ipa: "/prɑːmpt/", pos: "adj, v", meaning: "Ngay lập tức, nhanh chóng, đúng giờ; (v) thúc đẩy, nhắc", collocations: "prompt reply, prompt attention, prompt payment" },
      { id: "oth-valid", term: "Valid", ipa: "/ˈvælɪd/", pos: "adj", meaning: "Còn hiệu lực, hợp lệ, có giá trị pháp lý/sử dụng", collocations: "valid ID, valid through May, remain valid" },
      { id: "oth-attach", term: "Attach", ipa: "/əˈtætʃ/", pos: "v", meaning: "Đính kèm, gắn vào (= include, affix, append)", collocations: "attach a file, please find attached" },
      { id: "oth-estimate", term: "Estimate", ipa: "/ˈestɪmət/", pos: "n, v", meaning: "Bản báo giá, sự ước tính (= quotation, quote); ước tính", collocations: "cost estimate, provide an estimate" },
      { id: "oth-vary", term: "Vary", ipa: "/ˈveri/", pos: "v", meaning: "Thay đổi, biến đổi, khác nhau (= differ, adjust, modify)", collocations: "vary widely, prices may vary" },
      { id: "oth-distance", term: "Distance", ipa: "/ˈdɪstəns/", pos: "n", meaning: "Khoảng cách", collocations: "within walking distance, long distance" },
      { id: "oth-initial", term: "Initial / Initially", ipa: "/ɪˈnɪʃl/", pos: "adj / adv", meaning: "Ban đầu (= original / originally)", collocations: "initial stage, initially planned" },
      { id: "oth-extend", term: "Extend", ipa: "/ɪkˈstend/", pos: "v", meaning: "Kéo dài (thời gian, hiệu lực), gia hạn", collocations: "extend a deadline, extend a contract" },
      { id: "oth-expand", term: "Expand", ipa: "/ɪkˈspænd/", pos: "v", meaning: "Mở rộng (quy mô, thị trường, kinh doanh)", collocations: "expand the business, expand the market" },
      { id: "oth-consultant", term: "Consultant", ipa: "/kənˈsʌltənt/", pos: "n", meaning: "Cố vấn, chuyên gia tư vấn (= advisor)", collocations: "management consultant, hire a consultant" },
    ],
  },
];

/**
 * Từ đồng nghĩa / gần nghĩa của từng mục, XẾP THEO MỨC GẦN NGHĨA (gần nhất đứng đầu).
 * Ưu tiên các từ trong cùng nhóm (hiện kèm nghĩa); nhóm "Từ vựng quan trọng khác" dùng từ ngoài danh sách.
 * Khóa = id mục từ trong VOCAB_GROUPS.
 */
export const NEAR_SYNONYMS: Record<string, string[]> = {
  // Yêu cầu, đòi hỏi
  "req-request": ["Ask for", "Require", "Inquire"],
  "req-require": ["Request", "Ask for", "Inquire"],
  "req-inquire": ["Request", "Ask for", "Require"],
  "req-ask-for": ["Request", "Require", "Inquire"],
  // Nộp tài liệu
  "sub-hand-in": ["Turn in", "Submit", "File"],
  "sub-turn-in": ["Hand in", "Submit", "File"],
  "sub-submit": ["Hand in", "Turn in", "File"],
  "sub-file": ["Submit", "Hand in", "Turn in"],
  // Tăng cường, cải thiện
  "imp-enhance": ["Improve", "Boost", "Enrich", "Advance", "Promote"],
  "imp-improve": ["Enhance", "Boost", "Advance", "Enrich", "Promote"],
  "imp-promote": ["Boost", "Advance", "Enhance", "Improve", "Enrich"],
  "imp-enrich": ["Enhance", "Improve", "Boost", "Advance", "Promote"],
  "imp-advance": ["Promote", "Improve", "Enhance", "Boost", "Enrich"],
  "imp-boost": ["Enhance", "Promote", "Improve", "Advance", "Enrich"],
  // Lịch trình, kế hoạch
  "sch-itinerary": ["Schedule", "Timetable", "Plan", "Agenda", "Calendar"],
  "sch-schedule": ["Timetable", "Itinerary", "Calendar", "Agenda", "Plan"],
  "sch-plan": ["Schedule", "Agenda", "Itinerary", "Timetable", "Calendar"],
  "sch-agenda": ["Schedule", "Plan", "Itinerary", "Timetable", "Calendar"],
  "sch-timetable": ["Schedule", "Itinerary", "Calendar", "Agenda", "Plan"],
  "sch-calendar": ["Schedule", "Timetable", "Agenda", "Itinerary", "Plan"],
  // Nhóm, đội ngũ
  "grp-crew": ["Team", "Group", "Panel", "Board"],
  "grp-team": ["Crew", "Group", "Panel", "Board"],
  "grp-group": ["Team", "Crew", "Panel", "Board"],
  "grp-board": ["Panel", "Group", "Team", "Crew"],
  "grp-panel": ["Board", "Group", "Team", "Crew"],
  // Thực hiện, thi hành
  "exe-perform": ["Carry out", "Conduct", "Implement", "Adopt"],
  "exe-carry-out": ["Conduct", "Perform", "Implement", "Adopt"],
  "exe-conduct": ["Carry out", "Perform", "Implement", "Adopt"],
  "exe-implement": ["Carry out", "Adopt", "Perform", "Conduct"],
  "exe-adopt": ["Implement", "Carry out", "Perform", "Conduct"],
  // Kiểm tra, giám sát, quản lý
  "mon-inspect": ["Examine", "Go over", "Look over", "Monitor", "Investigate", "Observe", "Supervise", "Oversee", "Manage", "Direct"],
  "mon-examine": ["Inspect", "Go over", "Investigate", "Look over", "Observe", "Monitor", "Oversee", "Supervise", "Manage", "Direct"],
  "mon-supervise": ["Oversee", "Monitor", "Manage", "Direct", "Inspect", "Observe", "Examine", "Go over", "Look over", "Investigate"],
  "mon-manage": ["Direct", "Supervise", "Oversee", "Monitor", "Inspect", "Observe", "Examine", "Go over", "Look over", "Investigate"],
  "mon-investigate": ["Examine", "Inspect", "Go over", "Look over", "Observe", "Monitor", "Oversee", "Supervise", "Manage", "Direct"],
  "mon-direct": ["Manage", "Supervise", "Oversee", "Monitor", "Inspect", "Observe", "Examine", "Go over", "Look over", "Investigate"],
  "mon-oversee": ["Supervise", "Monitor", "Manage", "Direct", "Inspect", "Observe", "Examine", "Go over", "Look over", "Investigate"],
  "mon-look-over": ["Go over", "Examine", "Inspect", "Observe", "Monitor", "Investigate", "Oversee", "Supervise", "Manage", "Direct"],
  "mon-go-over": ["Look over", "Examine", "Inspect", "Investigate", "Observe", "Monitor", "Oversee", "Supervise", "Manage", "Direct"],
  "mon-observe": ["Monitor", "Examine", "Inspect", "Look over", "Oversee", "Supervise", "Go over", "Investigate", "Manage", "Direct"],
  "mon-monitor": ["Observe", "Oversee", "Supervise", "Inspect", "Examine", "Manage", "Direct", "Go over", "Look over", "Investigate"],
  // Vượt trội, nổi bật
  "exc-exceptional": ["Outstanding", "Extraordinary", "Remarkable"],
  "exc-outstanding": ["Exceptional", "Remarkable", "Extraordinary"],
  "exc-remarkable": ["Outstanding", "Extraordinary", "Exceptional"],
  "exc-extraordinary": ["Exceptional", "Remarkable", "Outstanding"],
  // Dự đoán, bất ngờ
  "pre-forecast": ["Predict", "Anticipate", "Foresee", "Expect"],
  "pre-foresee": ["Anticipate", "Predict", "Forecast", "Expect"],
  "pre-expect": ["Anticipate", "Predict", "Foresee", "Forecast"],
  "pre-anticipate": ["Foresee", "Expect", "Predict", "Forecast"],
  "pre-predict": ["Forecast", "Foresee", "Anticipate", "Expect"],
  "pre-unforeseen": ["Unexpected", "Unanticipated", "Unpredicted", "Sudden"],
  // Hoàn thành
  "cmp-complete": ["Finish", "Finalize", "Accomplish", "Fulfill"],
  "cmp-finalize": ["Complete", "Finish", "Fulfill", "Accomplish"],
  "cmp-finish": ["Complete", "Finalize", "Accomplish", "Fulfill"],
  "cmp-accomplish": ["Fulfill", "Complete", "Finish", "Finalize"],
  "cmp-fulfill": ["Accomplish", "Complete", "Finish", "Finalize"],
  // Xử lý, giải quyết
  "hdl-deal-with": ["Take care of", "Address", "Resolve", "Process"],
  "hdl-take-care-of": ["Deal with", "Address", "Resolve", "Process"],
  "hdl-address": ["Deal with", "Resolve", "Take care of", "Process"],
  "hdl-resolve": ["Address", "Deal with", "Take care of", "Process"],
  "hdl-process": ["Deal with", "Take care of", "Address", "Resolve"],
  // Tung ra, công bố, tiết lộ
  "rel-launch": ["Release", "Unveil", "Issue", "Publish", "Display", "Reveal", "Disclose", "Expose"],
  "rel-publish": ["Release", "Issue", "Disclose", "Reveal", "Launch", "Unveil", "Display", "Expose"],
  "rel-release": ["Launch", "Issue", "Publish", "Unveil", "Disclose", "Reveal", "Display", "Expose"],
  "rel-expose": ["Reveal", "Disclose", "Unveil", "Display", "Release", "Publish", "Issue", "Launch"],
  "rel-issue": ["Release", "Publish", "Launch", "Disclose", "Unveil", "Reveal", "Display", "Expose"],
  "rel-disclose": ["Reveal", "Expose", "Release", "Publish", "Unveil", "Issue", "Display", "Launch"],
  "rel-reveal": ["Disclose", "Unveil", "Expose", "Display", "Release", "Publish", "Launch", "Issue"],
  "rel-unveil": ["Reveal", "Launch", "Release", "Display", "Disclose", "Publish", "Issue", "Expose"],
  "rel-display": ["Unveil", "Reveal", "Expose", "Launch", "Release", "Publish", "Disclose", "Issue"],
  // Chỉ sự hư hỏng, trục trặc
  "brk-malfunction": ["Not working properly", "Out of order", "Defective", "Broken", "Out of service"],
  "brk-out-of-order": ["Broken", "Out of service", "Malfunction", "Not working properly", "Defective"],
  "brk-out-of-service": ["Out of order", "Not working properly", "Malfunction", "Broken", "Defective"],
  "brk-not-working": ["Malfunction", "Out of order", "Defective", "Broken", "Out of service"],
  "brk-broken": ["Out of order", "Defective", "Malfunction", "Not working properly", "Out of service"],
  "brk-defective": ["Malfunction", "Broken", "Not working properly", "Out of order", "Out of service"],
  // Từ vựng quan trọng khác (đồng nghĩa ngoài danh sách)
  "oth-specify": ["Stipulate", "State", "Detail", "Indicate"],
  "oth-verify": ["Confirm", "Check", "Validate", "Authenticate"],
  "oth-prompt": ["Immediate", "Quick", "Timely", "Punctual"],
  "oth-valid": ["Effective", "In effect", "Legitimate", "Acceptable"],
  "oth-attach": ["Include", "Append", "Affix", "Enclose"],
  "oth-estimate": ["Quotation", "Quote", "Assessment", "Approximation"],
  "oth-vary": ["Differ", "Fluctuate", "Change", "Modify", "Adjust"],
  "oth-distance": ["Range", "Span", "Gap"],
  "oth-initial": ["Original", "First", "Preliminary", "Opening"],
  "oth-extend": ["Prolong", "Lengthen", "Renew", "Expand"],
  "oth-expand": ["Enlarge", "Broaden", "Grow", "Extend"],
  "oth-consultant": ["Advisor", "Adviser", "Specialist", "Expert"],
};
