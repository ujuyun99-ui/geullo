# 글로 소통

고민이나 하고 싶은 이야기를 글로 남기면 전문가가 덧글로 의견을 남겨 주는 웹사이트예요.

## 파일
- `index.html`: 화면과 디자인
- `app.js`: 글쓰기, 덧글, 로그인, 전문가 관리 기능
- `config.js`: Supabase 연결 정보 (URL과 anon 키)
- `schema.sql`: Supabase 데이터베이스 설정

## 설정 순서
1. https://supabase.com 에서 무료 가입 후 새 프로젝트를 만들어요 (지역은 Northeast Asia (Seoul) 추천).
2. SQL Editor에 `schema.sql` 전체를 붙여 넣고 Run을 눌러요.
3. Project Settings → API에서 Project URL과 anon public 키를 복사해 `config.js`에 넣어요.
4. Authentication → URL Configuration의 Site URL에 사이트 주소(예: https://아이디.github.io/geullo/)를 넣어요.
5. 사이트에서 회원가입한 뒤, SQL Editor에서 아래를 실행하면 운영자가 돼요.
   `insert into admins (user_id) select id from auth.users where email = '내 이메일';`

## 올리기 (GitHub Pages)
저장소의 Settings → Pages에서 Branch를 `main`, 폴더를 `/ (root)`로 고르고 Save를 눌러요.
