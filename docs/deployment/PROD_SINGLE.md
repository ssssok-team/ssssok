# 운영 단일 앱 배포

## 자동 배포

- `deploy` 갱신 시 `PROD_SINGLE_ROLLOUT=true`이면 백엔드를 교체한다. 스위치를 끄면 이후 자동 교체가 중지된다. 진행 중인 SSM 명령과 별도의 웹 배포는 계속된다.
- API가 연속 3회 정상 응답하고 최신 운영 웹 실행이 같은 SHA로 성공해야 태그를 만든다. 웹은 약 10분까지 기다린다. 다른 커밋의 성공 기록은 인정하지 않는다.
- 웹이 실패하면 백엔드는 이미 교체됐을 수 있다. 같은 커밋으로 웹을 복구하고 최신 deploy와 API 버전을 확인한 뒤 아래 finalize 절차로 릴리스를 재시도한다.

## 무엇을 실행하나요?

main과 deploy 모두 새 구성을 포함하고 이전 deploy-prod.yml이 실행 경로에서 사라졌는지 확인한다. Actions에서 Backend Prod ECR Single App을 선택하고 deploy 브랜치와 검토한 최신 40자리 SHA를 지정한다.

| 모드 | 동작 | 성공 기준 |
|---|---|---|
| verify | ARM64 이미지 게시와 서버 검증 요청 | 요약의 명령 ID를 SSM에서 열어 Success와 Preflight OK 확인 |
| rollout | 새 이미지로 실행 중인 단일 앱 교체 | SSM 성공과 공개 health, version 확인 |
| finalize | 최초 기동과 태그 재시도용. 앱 교체 없이 API와 웹 배포 결과 확인 | 승인한 SHA와 공개 버전 일치 |

Actions secrets는 PROD_ECR_PUBLISH_ROLE_ARN, PROD_SSM_VERIFY_ROLE_ARN, PROD_SSM_VERIFY_INSTANCE_ID를 쓴다. 다른 SSM 명령의 출력을 읽는 권한은 없으므로 요청 접수와 실제 서버 결과를 구분한다.

## 처음 전환할 때

1. verify로 검증한 지문과 커밋을 기록한다. 기존 쓰기와 작업자를 멈춘 뒤 DB와 공용 데이터를 동기화하고 권한을 대조한다.
2. 서버에서 해당 지문의 최초 실행을 별도 승인한다. API와 MCP 인증서, 실제 콜백과 관측 신호를 확인한다. 기존 운영 승격과 DNS 전환은 각각 별도 작업이다.
3. 공개 서비스에서 새 SHA를 확인한 후에만 저장소 변수 PROD_CONFIRMED_SHA에 해당 SHA를 넣고 finalize를 실행한다. 종료 후 변수를 지운다.
4. 후속 배포를 열 때만 서버의 rollout.enabled와 저장소의 PROD_SINGLE_ROLLOUT=true를 설정한다. 자동화에서 최초 기동은 할 수 없다.

## 이후 교체와 실패 대응

rollout은 이미 서비스 중인 SHA를 거부한다. 마이그레이션이 달라지면 서버에서 교체를 중단한다. 단일 앱이 재기동되는 동안 잠깐 요청이 실패할 수 있다. 교체 실패 시 이전 이미지 복귀를 시도하므로 SSM과 공개 버전을 확인한다. DB 변경은 자동 복구되지 않는다.

공개 상태와 전체 SHA가 연속 세 번 일치해야 한다. 태그를 쓰기 직전 최신 deploy 커밋과 응답을 다시 확인한다. 기존 태그가 다른 커밋을 가리키면 중단한다. 누락된 태그는 한 번의 원자적 push로 생성한다. 새 이미지가 이미 서비스 중이면 재배포 대신 승인된 finalize로 태그와 릴리스를 복구한다.

기존 [블루 그린 워크플로](archive/prod-blue-green/deploy-prod.yml.txt)는 참고용이다. 문장 부호만 다듬었다. 복원할 때는 두 배포가 동시에 실행되지 않도록 별도 리뷰를 거친다.
