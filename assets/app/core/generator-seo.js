/** @param {string} typeId @param {string} name */
export function generatorSubject(typeId, name) {
  if (["resident-id", "hk-macau-residence", "taiwan-residence"].includes(typeId)) return `${name} 公民身份号码`;
  if (typeId === "permanent-resident") return `${name} 证件号码`;
  if (typeId === "driver-file") return "机动车驾驶证 档案编号";
  return name;
}

/** 构建与浏览器共用，不在首屏载入编码规则库。 @param {string} typeId @param {string} name @param {string} route */
export function generatorMetadata(typeId, name, route) {
  const subject = generatorSubject(typeId, name);
  const pageName = `${subject} 生成`;
  const description = `${subject}本地生成工具：按编码规则选择或填写字段，生成号码并查看规则说明。全部在浏览器本地处理，不上传、不存储；生成结果不代表已获签发或分配。`;
  return {
    subject, pageName, description,
    title: `${pageName} · China Code Kit`,
    canonical: `https://id.songming.org/encode/${route}/`,
  };
}
