// 확장의 이름.
//
// NAME  화면에 보이는 이름. 이름을 바꿀 때는 여기(NAME, FILE_NAME)와 manifest.json의 display_name, README만 고치면 된다.
// ID    내부 이름. 설정 저장 키(extensionSettings.taekku), 서버에 올리는 파일 이름(taekku-…),
//       포켓태번이 만든 요소의 id에 쓰인다. 바꾸면 사용자가 저장해 둔 설정과 올려 둔 파일을 찾지 못하므로
//       화면 이름을 바꾸더라도 이 값은 그대로 둔다.
// CSS 클래스·변수의 tk- 접두어도 내부 이름이라 바꾸지 않는다.

export const NAME = '포켓태번';
export const ID = 'taekku';
// 내려받는 파일(설정 내보내기) 이름에 쓰는 영문 이름. 화면 이름과 함께 바꿔도 된다(예전 이름으로 내보낸 파일도 그대로 읽는다).
export const FILE_NAME = 'PocketTavern';

/** 콘솔에 남기는 오류 앞머리 */
export const LOG = `[${NAME}]`;
