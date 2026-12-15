exports.main = async () => {
  const message = `Deployed by GitHub Action PoC. The time is ${new Date().toString()}`;
  console.log(message);
  return {
    statusCode: 200,
    body: message
  };
};
