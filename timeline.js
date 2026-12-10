// 일정 탭 로드맵.
// TIMELINE: 날짜가 정해진 시험 (공식 페이지에서 확인, 2026-11-26). 어느 시즌이든 그 날짜 그대로.
// TL_TEMPLATE: 지원 시즌 A(지원서를 내는 가을의 연도)에 맞춰 옮기는 할 일. dy는 A에서 더하는 해, m은 월.
(function () {
  const SAT = 'https://satsuite.collegeboard.org/sat/dates-deadlines';
  const AP = 'https://apstudents.collegeboard.org/exam-dates';

  window.TL_SOURCES = { SAT, AP };

  // kind: test(시험) | reg(접수 마감) | ap
  window.TIMELINE = [
    { id: 'sat-2612', date: '2026-12-05', kind: 'test', title: 'SAT', src: SAT },
    { id: 'sat-2703-reg', date: '2027-02-19', kind: 'reg', title: '3월 SAT 접수 마감', src: SAT },
    { id: 'sat-2703', date: '2027-03-06', kind: 'test', title: 'SAT', src: SAT },
    { id: 'sat-2705-reg', date: '2027-04-16', kind: 'reg', title: '5월 SAT 접수 마감', src: SAT },
    { id: 'sat-2705', date: '2027-05-01', kind: 'test', title: 'SAT', src: SAT },
    { id: 'ap-bio', date: '2027-05-03', kind: 'ap', ap: 'Biology', title: 'AP Biology', src: AP },
    { id: 'ap-micro', date: '2027-05-04', kind: 'ap', ap: 'Microeconomics', title: 'AP Microeconomics', src: AP },
    { id: 'ap-phys1', date: '2027-05-05', kind: 'ap', ap: 'Physics 1', title: 'AP Physics 1', src: AP },
    { id: 'ap-chem', date: '2027-05-06', kind: 'ap', ap: 'Chemistry', title: 'AP Chemistry', src: AP },
    { id: 'ap-calcbc', date: '2027-05-10', kind: 'ap', ap: 'Calculus BC', title: 'AP Calculus BC', src: AP },
    { id: 'ap-stats', date: '2027-05-11', kind: 'ap', ap: 'Statistics', title: 'AP Statistics', src: AP },
    { id: 'ap-lang', date: '2027-05-12', kind: 'ap', ap: 'English Language', title: 'AP English Language', src: AP },
    { id: 'ap-csa', date: '2027-05-12', kind: 'ap', ap: 'Computer Science A', title: 'AP Computer Science A', src: AP },
    { id: 'ap-psych', date: '2027-05-14', kind: 'ap', ap: 'Psychology', title: 'AP Psychology', src: AP },
    { id: 'sat-2706-reg', date: '2027-05-21', kind: 'reg', title: '6월 SAT 접수 마감', src: SAT },
    { id: 'sat-2706', date: '2027-06-05', kind: 'test', title: 'SAT', src: SAT },
    { id: 'sat-2708', date: '2027-08-28', kind: 'test', title: 'SAT', note: '예정', src: SAT },
    { id: 'sat-2709', date: '2027-09-18', kind: 'test', title: 'SAT', note: '예정', src: SAT },
    { id: 'sat-2710', date: '2027-10-09', kind: 'test', title: 'SAT', note: '예정', src: SAT },
    { id: 'sat-2711', date: '2027-11-06', kind: 'test', title: 'SAT', note: '예정', src: SAT },
    { id: 'sat-2712', date: '2027-12-04', kind: 'test', title: 'SAT', note: '예정', src: SAT },
  ];
  // SAT 날짜가 나와 있는 마지막 날 (이 뒤는 '보통 이맘때'로만 안내)
  window.TL_KNOWN_UNTIL = '2027-12-31';

  // kind: app(원서) | todo(추천 할 일) | after(결과 뒤)
  // d가 있으면 그날, 없으면 그달. who: 'dom'은 미국 시민권/영주권만, 'intl'은 국제학생만
  window.TL_TEMPLATE = [
    { id: 't-explore', dy: -2, m: 3, kind: 'todo', title: '관심 분야 정해 활동 시작 (동아리, 연구, 대회)' },
    { id: 't-summer1', dy: -2, m: 6, kind: 'todo', title: '첫 여름방학 계획 (프로그램, 프로젝트, 독서)' },
    { id: 't-test1', dy: -2, m: 12, kind: 'todo', title: 'SAT, TOEFL 첫 시험 시기 정하기' },
    { id: 't-summer2', dy: -1, m: 4, kind: 'todo', title: '두 번째 여름방학 계획, 여름 프로그램 지원' },
    { id: 'm-list1', dy: -1, m: 12, kind: 'todo', title: '학교 리스트 1차 정리' },
    { id: 'm-rw', dy: -1, m: 12, kind: 'todo', title: '겨울방학에 SAT 집중' },
    { id: 'm-awards', dy: 0, m: 2, kind: 'todo', title: '대회 결과를 수상 칸에 정리' },
    { id: 'm-recs-pick', dy: 0, m: 3, kind: 'todo', title: '추천서 부탁할 선생님 2명 정하기 (이과 1, 인문 1)' },
    { id: 'm-summer', dy: 0, m: 4, kind: 'todo', title: '마지막 여름방학 계획 확정 (연구, 프로그램)' },
    { id: 'm-recs-ask', dy: 0, m: 6, kind: 'todo', title: '방학 전에 추천서 정식 부탁' },
    { id: 'm-counselor', dy: 0, m: 6, kind: 'todo', title: '카운슬러와 학교 리스트 상의' },
    { id: 'm-essay', dy: 0, m: 7, kind: 'todo', title: '본 에세이 주제 정하고 초안' },
    { id: 'm-acts', dy: 0, m: 7, kind: 'todo', title: '활동 10칸, 수상 5칸 초안' },
    { id: 'ca-open', dy: 0, m: 8, d: 1, kind: 'app', title: '커먼앱 새 시즌 열림', note: '매년 8월 1일' },
    { id: 'm-early', dy: 0, m: 8, kind: 'todo', title: '얼리 학교 확정' },
    { id: 'm-supp', dy: 0, m: 8, kind: 'todo', title: '새 시즌 보충 에세이 질문 확인하고 쓰기 시작' },
    { id: 'm-intv', dy: 0, m: 9, kind: 'todo', title: '인터뷰 신청 (학교별 마감 확인)' },
    { id: 'css-open', dy: 0, m: 10, d: 1, kind: 'app', title: 'CSS Profile 열림', note: '매년 10월 1일' },
    { id: 'fafsa-open', dy: 0, m: 10, d: 1, kind: 'app', title: 'FAFSA 열림', note: '미국 시민권, 영주권 학생', who: 'dom' },
    { id: 'm-css', dy: 0, m: 10, kind: 'todo', title: '얼리 학교 재정 서류 (CSS Profile 등)' },
    { id: 'm-final', dy: 0, m: 10, kind: 'todo', title: '얼리 원서 최종 점검, 점수 보내기' },
    { id: 'm-rd', dy: 0, m: 11, kind: 'todo', title: '정시 원서와 보충 에세이 마무리' },
    { id: 'm-dec', dy: 0, m: 12, kind: 'todo', title: '얼리 결과 확인, 내 목록 탭 12월 시나리오대로' },
    { id: 't-rd', dy: 1, m: 1, kind: 'todo', title: '정시 원서 제출 (대부분 1/1~1/15), 중간 성적표 부탁' },
    { id: 't-loci', dy: 1, m: 2, kind: 'todo', title: '보류된 학교에 계속 관심 편지, 새 소식 보내기' },
    { id: 't-rdout', dy: 1, m: 3, kind: 'after', title: '정시 결과 발표 (3월 중순~4월 초)' },
    { id: 't-compare', dy: 1, m: 4, kind: 'after', title: '합격한 곳 장학금 통지서 비교, 필요하면 재심 요청' },
    { id: 't-may1', dy: 1, m: 5, d: 1, kind: 'after', title: '등록 마감 (예치금), 대기자 명단 응답', note: '미국 대부분 5월 1일' },
    { id: 't-visa', dy: 1, m: 6, kind: 'after', title: 'I-20 받고 F-1 비자 인터뷰 예약', who: 'intl' },
    { id: 't-final', dy: 1, m: 7, kind: 'after', title: '최종 성적표 보내기, 기숙사와 건강 서류' },
  ];
})();
